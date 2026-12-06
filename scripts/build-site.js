// Builds the GitHub Pages site into dist/: the site pages plus the launcher demo at /demo/.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(path.join(root, 'site'), dist, { recursive: true });
fs.mkdirSync(path.join(dist, 'demo'));
for (const f of ['index.html', 'core.js', 'tailwind.css', 'icon.png']) {
  fs.copyFileSync(path.join(root, 'app', f), path.join(dist, 'demo', f));
}
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log('Built site into dist/');
