// Receives reports from scripts/tv-diag.js on the TV, and sends it remote presses and style requests.
//
//   node scripts/diag-server.js [port]      (default 8787; the TV must be able to reach this machine)
//
// Reports print here and are appended to build/diag.log, one JSON line each. Type commands to drive the TV:
//   key ArrowDown        a remote press (arrows, Enter, Escape, 1-4 for red, green, yellow, blue)
//   keys 2 2 2           several presses, one per poll
//   styles #inks         the computed styles of an element
//   probe                what the TV's platform APIs offer (installed apps, keys, inputs, usage history)
const http = require('http');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

/** Parse a typed command into queue entries, or null when it isn't one. */
function parseCommand(line) {
  const [cmd, ...rest] = line.trim().split(/\s+/);
  if (cmd === 'key' && rest.length === 1) return [{ key: rest[0] }];
  if (cmd === 'keys' && rest.length) return rest.map((key) => ({ key }));
  if (cmd === 'styles' && rest.length) return [{ styles: rest.join(' ') }];
  if (cmd === 'probe' && !rest.length) return [{ probe: true }];
  return null;
}

/** A one-line summary of a report for the terminal. */
function summary(r) {
  if (r.type === 'fps') return `fps ${r.fps}  ${r.look || ''}  ${r.paper || ''}`;
  if (r.type === 'key') return `key ${r.key || r.code}: ${r.ms} ms to screen`;
  if (r.type === 'error') return `ERROR ${r.message} (${r.src}:${r.line})`;
  if (r.type === 'hello') return `hello ${r.ua}\n  screen ${r.screen} dpr ${r.dpr} viewport ${r.viewport} inner ${r.inner}`;
  if (r.type === 'styles') return `styles ${r.selector}\n${r.missing ? '  (no such element)' : Object.entries(r.styles).map(([k, v]) => `  ${k}: ${v}`).join('\n')}`;
  if (r.type === 'visible') return `visible ${r.state}`;
  if (r.type === 'note') return `note ${r.what}${r.detail ? ': ' + r.detail : ''}`;
  if (r.type === 'probe') return `probe\n${JSON.stringify(r, null, 2)}`;
  return JSON.stringify(r);
}

function start(port = 8787, { log = path.join(__dirname, '..', 'build', 'diag.log'), out = console.log } = {}) {
  const queue = [];
  fs.mkdirSync(path.dirname(log), { recursive: true });
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.method === 'POST' && req.url === '/report') {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
      req.on('end', () => {
        try { const r = JSON.parse(body); fs.appendFileSync(log, JSON.stringify(r) + '\n'); out(summary(r)); } catch (e) { /* ignore junk */ }
        res.writeHead(204).end();
      });
      return;
    }
    if (req.method === 'GET' && req.url === '/next') {
      // one key per poll, so the UI has time to react between presses
      const next = queue.length ? [queue.shift()] : [];
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(next));
      return;
    }
    res.writeHead(404).end();
  });
  server.queue = queue;
  return new Promise((resolve) => server.listen(port, '0.0.0.0', () => resolve(server)));
}

module.exports = { parseCommand, summary, start };

if (require.main === module) {
  const port = Number(process.argv[2] || 8787);
  start(port).then((server) => {
    console.log(`Diagnostics server on port ${port}. Deploy with DIAG_URL=http://<this machine's address>:${port} npm run deploy -- --diag`);
    readline.createInterface({ input: process.stdin }).on('line', (line) => {
      const cmds = parseCommand(line);
      if (cmds) server.queue.push(...cmds);
      else if (line.trim()) console.log('Commands: key <name> | keys <name> <name> ... | styles <selector> | probe');
    });
  });
}
