const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const deploy = require('../../scripts/deploy.js');
const diag = require('../../scripts/diag-server.js');

const env = { TV_HOST: '192.168.4.84', TIZEN_HOME: '/opt/tizen-studio' };
const commands = (steps) => steps.filter((s) => s.run).map((s) => s.run.map((a) => path.basename(a)).join(' '));

test('deploy: build, sign with the profile, connect, install and launch', () => {
  const steps = deploy.plan(deploy.parseArgs([]), env);
  assert.deepEqual(commands(steps).map((c) => c.replace(/\S*build[\\/]deploy/, 'STAGE')), [
    'npm run build:css',
    'tizen package -t wgt -s halftone -- deploy',
    'sdb connect 192.168.4.84:26101',
    'tizen install -n Halftone.wgt -s 192.168.4.84:26101 -- deploy',
    'tizen run -p HltnLnchr0.Halftone -s 192.168.4.84:26101',
  ]);
  assert.deepEqual(steps.filter((s) => s.fn).map((s) => s.fn), ['stageApp', 'nameWgt']);
});

test('deploy: a release is fetched and re-signed instead of built', () => {
  const steps = deploy.plan(deploy.parseArgs(['--release', 'v0.2.0']), { ...env, TIZEN_PROFILE: 'mine', TV_HOST: '10.0.0.9:26101' });
  const fetch = steps.find((s) => s.fn === 'fetchRelease');
  assert.equal(fetch.args[0], 'https://github.com/Ranjandas/halftone/releases/download/v0.2.0/Halftone.wgt');
  assert.ok(!commands(steps).includes('npm run build:css'));
  assert.ok(commands(steps).includes('tizen package -t wgt -s mine -- deploy'));
  assert.ok(commands(steps).includes('sdb connect 10.0.0.9:26101'));
});

test('deploy: --diag needs DIAG_URL, and bad options are explained', () => {
  assert.throws(() => deploy.plan(deploy.parseArgs(['--diag']), env), /DIAG_URL/);
  assert.ok(deploy.plan(deploy.parseArgs(['--diag']), { ...env, DIAG_URL: 'http://192.168.4.47:8787' }).some((s) => s.fn === 'addDiag'));
  assert.throws(() => deploy.plan(deploy.parseArgs([]), {}), /TV_HOST/);
  assert.throws(() => deploy.parseArgs(['--release', 'latest']), /version tag/);
  assert.throws(() => deploy.parseArgs(['--frobnicate']), /Unknown option/);
  assert.equal(deploy.parseArgs(['--dry-run']).dryRun, true);
});

test('deploy: staging copies the app without old packages, and names the signed package', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'halftone-deploy-'));
  const app = path.join(tmp, 'app');
  fs.mkdirSync(path.join(app, 'js'), { recursive: true });
  fs.writeFileSync(path.join(app, 'index.html'), '<body></body>');
  fs.writeFileSync(path.join(app, 'config.xml'), '<widget>\n    <tizen:privilege name="http://tizen.org/privilege/internet"/>\n    <tizen:profile name="tv-samsung"/>\n</widget>');
  fs.writeFileSync(path.join(app, 'js', 'main.js'), '');
  fs.writeFileSync(path.join(app, 'Old Build.wgt'), '');
  fs.writeFileSync(path.join(app, '.DS_Store'), '');
  const stage = path.join(tmp, 'stage');
  deploy.work.stageApp(app, stage);
  assert.deepEqual(fs.readdirSync(stage).sort(), ['config.xml', 'index.html', 'js']);
  deploy.work.addDiag(stage, 'http://10.0.0.2:8787');
  assert.match(fs.readFileSync(path.join(stage, 'index.html'), 'utf8'), /HALFTONE_DIAG="http:\/\/10\.0\.0\.2:8787"[\s\S]*tv-diag\.js/);
  assert.ok(fs.existsSync(path.join(stage, 'js', 'tv-diag.js')));
  assert.match(fs.readFileSync(path.join(stage, 'config.xml'), 'utf8'), /privilege\/apphistory\.read"[\s\S]*<tizen:profile/);
  fs.writeFileSync(path.join(stage, 'Halftone Launcher.wgt'), 'signed');
  deploy.work.nameWgt(stage, 'Halftone.wgt');
  assert.equal(fs.readFileSync(path.join(stage, 'Halftone.wgt'), 'utf8'), 'signed');
});

test('diagnostics server: commands queue up and reports are logged', async () => {
  assert.deepEqual(diag.parseCommand('key ArrowDown'), [{ key: 'ArrowDown' }]);
  assert.deepEqual(diag.parseCommand('keys 2 2'), [{ key: '2' }, { key: '2' }]);
  assert.deepEqual(diag.parseCommand('styles #home .f'), [{ styles: '#home .f' }]);
  assert.deepEqual(diag.parseCommand('probe'), [{ probe: true }]);
  assert.equal(diag.parseCommand('hello'), null);
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'halftone-diag-')), 'diag.log');
  const lines = [];
  const server = await diag.start(0, { log, out: (l) => lines.push(l) });
  const { port } = server.address();
  const req = (method, p, body) => new Promise((resolve) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: p }, (res) => { let d = ''; res.on('data', (c) => { d += c; }); res.on('end', () => resolve(d)); });
    r.end(body);
  });
  server.queue.push({ key: 'Enter' }, { key: 'Escape' });
  assert.equal(await req('GET', '/next'), '[{"key":"Enter"}]');
  await req('POST', '/report', JSON.stringify({ type: 'fps', fps: 59.8, look: 'dots' }));
  assert.match(lines[0], /^fps 59\.8\s+dots/);
  assert.match(fs.readFileSync(log, 'utf8'), /"fps":59.8/);
  server.close();
});
