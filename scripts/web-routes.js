// After `expo export -p web` (single-page output), copy index.html into a folder per
// tab so links like /journal open directly on any static web host.
const fs = require('fs');
const path = require('path');
const dist = path.join(__dirname, '..', 'dist');
const html = fs.readFileSync(path.join(dist, 'index.html'));
const routes = ['read', 'journal', 'prayer', 'player', 'welcome', 'settings', 'appearance', 'account', 'sign-in', 'sign-in-email', 'sign-up', 'about', 'privacy'];
for (const route of routes) {
  fs.mkdirSync(path.join(dist, route), { recursive: true });
  fs.writeFileSync(path.join(dist, route, 'index.html'), html);
}
fs.writeFileSync(path.join(dist, '404.html'), html);
console.log(`Added route pages: ${routes.map((r) => '/' + r).join(' ')} and 404.html`);
