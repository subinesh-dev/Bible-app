// After `expo export -p web` (single-page output), copy index.html into a folder per
// tab so links like /journal open directly on any static web host.
const fs = require('fs');
const path = require('path');
const dist = path.join(__dirname, '..', 'dist');
const html = fs.readFileSync(path.join(dist, 'index.html'));
for (const route of ['read', 'journal', 'prayer']) {
  fs.mkdirSync(path.join(dist, route), { recursive: true });
  fs.writeFileSync(path.join(dist, route, 'index.html'), html);
}
fs.writeFileSync(path.join(dist, '404.html'), html);
console.log('Added route pages: /read /journal /prayer and 404.html');
