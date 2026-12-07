const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { packageWgt, FILES } = require('../../scripts/package-wgt.js');

const root = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('the .wgt holds exactly the app files, with config.xml at the root', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'halftone-'));
  const wgt = packageWgt(dir);
  const listed = execFileSync('unzip', ['-Z1', wgt], { encoding: 'utf8' }).trim().split('\n').sort();
  assert.deepEqual(listed, [...FILES].sort());
});

test('every local file the launcher loads is packaged', () => {
  const html = read('app/index.html');
  const refs = [...html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map((m) => m[1]);
  // files a stylesheet pulls in (fonts), relative to that stylesheet
  for (const css of refs.filter((r) => r.endsWith('.css'))) {
    for (const m of read('app/' + css).matchAll(/url\(["']?(\.{1,2}\/[^)"']+)["']?\)/g)) {
      refs.push(path.posix.normalize(path.posix.join(path.posix.dirname(css), m[1])));
    }
  }
  assert.ok(refs.length >= 10);
  for (const r of refs) assert.ok(FILES.includes(r), `${r} is loaded by the launcher but not packaged`);
});

test('every UI script in app/js is loaded by index.html', () => {
  const html = read('app/index.html');
  for (const f of FILES.filter((f) => f.startsWith('js/'))) assert.match(html, new RegExp(`src="\\./${f}"`), `${f} is not loaded`);
});

test('the two typefaces are bundled, not loaded from the internet', () => {
  const html = read('app/index.html');
  assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  for (const f of ['fonts/literata.woff2', 'fonts/figtree.woff2', 'fonts/OFL.txt']) assert.ok(FILES.includes(f), `${f} is packaged`);
});

test('config.xml is a valid Tizen TV app definition', () => {
  const xml = read('app/config.xml');
  const pkg = JSON.parse(read('package.json'));
  assert.match(xml, new RegExp(`<widget[^>]*version="${pkg.version.replace(/\./g, '\\.')}"`));
  const id = xml.match(/<tizen:application id="([^"]+)" package="([^"]+)"/);
  assert.ok(id, 'tizen:application is present');
  assert.match(id[2], /^[A-Za-z0-9]{10}$/, 'package id is 10 letters or digits');
  assert.equal(id[1].split('.')[0], id[2], 'application id starts with the package id');
  assert.match(xml, /<content src="index\.html"\/>/);
  assert.match(xml, /<icon src="icon\.png"\/>/);
  assert.match(xml, /tizen:profile name="tv-samsung"/);
  for (const p of ['tv.inputdevice', 'application.launch', 'application.info', 'internet', 'filesystem.read', 'filesystem.write', 'tv.window']) {
    assert.match(xml, new RegExp(`privilege/${p.replace('.', '\\.')}"`), `declares ${p}`);
  }
});
