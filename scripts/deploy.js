// One command from source (or a GitHub release) to Halftone running on a Samsung TV in Developer Mode.
//
//   npm run deploy                       build the CSS, sign with your Samsung certificate, install, launch
//   npm run deploy -- --release v0.2.0   fetch that release's Halftone.wgt, re-sign it, install, launch
//   npm run deploy -- --diag             also include the diagnostics script (see docs/debugging-on-tv.md)
//   npm run deploy -- --dry-run          print the commands without running them
//
// Settings come from environment variables:
//   TV_HOST         the TV's address, such as 192.168.4.84 (port 26101 is added when missing)   required
//   TIZEN_PROFILE   the Tizen Studio security profile holding your Samsung certificate          default: halftone
//   TIZEN_HOME      where Tizen Studio is installed                                              default: ~/tizen-studio
//   DIAG_URL        where --diag sends its reports, such as http://192.168.4.47:8787               needed with --diag
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '..');
const RELEASES = 'https://github.com/Ranjandas/halftone/releases/download';

function parseArgs(argv) {
  const opts = { release: null, diag: false, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--release') opts.release = argv[++i];
    else if (a.startsWith('--release=')) opts.release = a.slice(10);
    else if (a === '--diag') opts.diag = true;
    else if (a === '--dry-run' || a === '-n') opts.dryRun = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else throw new Error(`Unknown option ${a}. Try --help.`);
  }
  if (opts.release !== null && !/^v\d+\.\d+\.\d+(-[\w.]+)?$/.test(opts.release || '')) throw new Error('--release needs a version tag such as v0.2.0');
  return opts;
}

/** The TV's sdb serial: host:port, with Tizen's developer port 26101 when none is given. */
function tvSerial(host) {
  if (!host) throw new Error('Set TV_HOST to the TV\'s address, for example TV_HOST=192.168.4.84');
  return /:\d+$/.test(host) ? host : `${host}:26101`;
}

/** The Tizen app id from config.xml, for launching. */
function appId(configXml) {
  const m = configXml.match(/<tizen:application id="([^"]+)"/);
  if (!m) throw new Error('config.xml has no tizen:application id');
  return m[1];
}

/**
 * Every step of a deploy as data, so it can be printed (--dry-run) and tested without a TV.
 * Steps are { run: [command, ...args], cwd? } or { note } or { fn: name, args } for work done in Node.
 */
function plan(opts, env = process.env, config = fs.readFileSync(path.join(root, 'app', 'config.xml'), 'utf8')) {
  const home = env.TIZEN_HOME || path.join(os.homedir(), 'tizen-studio');
  const tizen = path.join(home, 'tools', 'ide', 'bin', process.platform === 'win32' ? 'tizen.bat' : 'tizen');
  const sdb = path.join(home, 'tools', process.platform === 'win32' ? 'sdb.exe' : 'sdb');
  const profile = env.TIZEN_PROFILE || 'halftone';
  const serial = tvSerial(env.TV_HOST);
  const stage = path.join(root, 'build', 'deploy');
  if (opts.diag && !env.DIAG_URL) throw new Error('Set DIAG_URL to the diagnostics server, for example DIAG_URL=http://192.168.4.47:8787');
  const steps = [];
  if (opts.release) {
    steps.push({ note: `Fetching ${opts.release} from GitHub releases` });
    steps.push({ fn: 'fetchRelease', args: [`${RELEASES}/${opts.release}/Halftone.wgt`, stage] });
  } else {
    steps.push({ run: ['npm', 'run', 'build:css'], cwd: root });
    steps.push({ fn: 'stageApp', args: [path.join(root, 'app'), stage] });
  }
  if (opts.diag) steps.push({ fn: 'addDiag', args: [stage, env.DIAG_URL] });
  // Tizen names the package after the app's display name; the result is renamed to a fixed name without spaces
  steps.push({ run: [tizen, 'package', '-t', 'wgt', '-s', profile, '--', stage] });
  steps.push({ fn: 'nameWgt', args: [stage, 'Halftone.wgt'] });
  steps.push({ run: [sdb, 'connect', serial] });
  steps.push({ run: [tizen, 'install', '-n', 'Halftone.wgt', '-s', serial, '--', stage] });
  steps.push({ run: [tizen, 'run', '-p', appId(config), '-s', serial] });
  return steps;
}

/** Permissions a --diag build asks for on top of Halftone's own, so `probe` can tell which ones the TV grants. */
const DIAG_PRIVILEGES = [
  'http://tizen.org/privilege/apphistory.read', 'http://tizen.org/privilege/tv.window', 'http://tizen.org/privilege/tv.channel',
  'http://tizen.org/privilege/tv.audio', 'http://tizen.org/privilege/tv.display', 'http://tizen.org/privilege/system',
  'http://developer.samsung.com/privilege/productinfo', 'http://developer.samsung.com/privilege/avinfo', 'http://developer.samsung.com/privilege/tvinfo',
];

// ---- the work done in Node ----
const work = {
  /** A clean copy of app/ to package (tizen package writes into the folder it signs). */
  stageApp(from, to) {
    fs.rmSync(to, { recursive: true, force: true });
    fs.cpSync(from, to, { recursive: true, filter: (src) => !/\.wgt$|(^|[\\/])\./.test(path.relative(from, src)) });
  },
  /** Download a release .wgt and unzip it, so it can be signed with this machine's certificate. */
  fetchRelease(url, to) {
    fs.rmSync(to, { recursive: true, force: true });
    fs.mkdirSync(to, { recursive: true });
    const wgt = path.join(os.tmpdir(), `halftone-${Date.now()}.wgt`);
    execFileSync('curl', ['-fsSL', '-o', wgt, url], { stdio: 'inherit' });
    execFileSync('unzip', ['-q', '-o', wgt, '-d', to], { stdio: 'inherit' });
    // an earlier signature would make the new one invalid
    for (const f of fs.readdirSync(to)) if (/^(author-signature|signature\d+)\.xml$/.test(f)) fs.rmSync(path.join(to, f));
    fs.rmSync(wgt, { force: true });
  },
  /** Include the diagnostics script (scripts/tv-diag.js) and tell it where to report. */
  addDiag(dir, url) {
    fs.copyFileSync(path.join(__dirname, 'tv-diag.js'), path.join(dir, 'js', 'tv-diag.js'));
    const index = path.join(dir, 'index.html');
    const html = fs.readFileSync(index, 'utf8');
    // webapis.js lives on the TV, not in the package
    fs.writeFileSync(index, html.replace('</body>', `<script src="$WEBAPIS/webapis/webapis.js"></script>\n<script>window.HALFTONE_DIAG=${JSON.stringify(url)}</script>\n<script src="./js/tv-diag.js"></script>\n</body>`));
    // extra permissions for the probe only, to learn which platform features a sideloaded app can use
    const config = path.join(dir, 'config.xml');
    const xml = fs.readFileSync(config, 'utf8');
    const extra = DIAG_PRIVILEGES.filter((p) => !xml.includes(`"${p}"`)).map((p) => `    <tizen:privilege name="${p}"/>`).join('\n');
    fs.writeFileSync(config, xml.replace('    <tizen:profile', `${extra}\n    <tizen:profile`));
  },
  /** Rename the signed package (named after the display name) to a fixed name without spaces. */
  nameWgt(dir, name) {
    const wgts = fs.readdirSync(dir).filter((f) => f.endsWith('.wgt'));
    if (!wgts.length) throw new Error('tizen package made no .wgt. Check the security profile name.');
    const newest = wgts.map((f) => [f, fs.statSync(path.join(dir, f)).mtimeMs]).sort((a, b) => b[1] - a[1])[0][0];
    if (newest !== name) fs.renameSync(path.join(dir, newest), path.join(dir, name));
  },
};

function describe(step) {
  if (step.note) return `# ${step.note}`;
  if (step.fn) return `# ${step.fn}(${step.args.map((a) => JSON.stringify(a)).join(', ')})`;
  return step.run.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ');
}

function deploy(opts, env = process.env) {
  const steps = plan(opts, env);
  for (const step of steps) {
    console.log(describe(step));
    if (opts.dryRun || step.note) continue;
    if (step.fn) work[step.fn](...step.args);
    else execFileSync(step.run[0], step.run.slice(1), { cwd: step.cwd || root, stdio: 'inherit' });
  }
  if (!opts.dryRun) console.log('Halftone is running on the TV.');
}

module.exports = { parseArgs, tvSerial, appId, plan, work, describe };

if (require.main === module) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.help) console.log(fs.readFileSync(__filename, 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
    else deploy(opts);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
