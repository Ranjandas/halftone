// Packages app/ as an unsigned Halftone.wgt (a zip with config.xml at its root).
// Installers such as TizenBrew Installer sign it with your own Samsung certificate.
// Usage: node scripts/package-wgt.js [outDir]   (default: build/)
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const app = path.join(root, 'app');
const FILES = ['config.xml', 'index.html', 'core.js', 'tailwind.css', 'icon.png'];

function packageWgt(outDir = path.join(root, 'build')) {
  for (const f of FILES) {
    if (!fs.existsSync(path.join(app, f))) throw new Error(`Missing app/${f}. Run "npm run build:css" first.`);
  }
  const version = require(path.join(root, 'package.json')).version;
  const config = fs.readFileSync(path.join(app, 'config.xml'), 'utf8');
  const m = config.match(/<widget[^>]*\sversion="([^"]+)"/);
  if (!m || m[1] !== version) throw new Error(`config.xml version (${m && m[1]}) must match package.json version (${version}).`);
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, 'Halftone.wgt');
  fs.rmSync(out, { force: true });
  execFileSync('zip', ['-X', '-q', out, ...FILES], { cwd: app });
  return out;
}

module.exports = { packageWgt, FILES };

if (require.main === module) {
  const out = packageWgt(process.argv[2] && path.resolve(process.argv[2]));
  console.log(`Packaged ${path.relative(root, out)}`);
}
