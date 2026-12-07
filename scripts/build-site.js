// Builds the GitHub Pages site into dist/: the site pages plus the launcher demo at /demo/.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(path.join(root, 'site'), dist, { recursive: true });
// the whole app folder (scripts, styles, fonts), minus the Tizen-only config.xml
fs.cpSync(path.join(root, 'app'), path.join(dist, 'demo'), { recursive: true, filter: (src) => !src.endsWith('config.xml') });
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log('Built site into dist/');
