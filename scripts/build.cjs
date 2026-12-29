const fs = require('node:fs');
const path = require('node:path');
const assets = require('./assets.cjs');

const publicFiles = [
  ...fs.readdirSync('.').filter(name => name.endsWith('.html')),
  'style.css', 'admin', 'fonts', 'js', 'img/brand.svg', 'img/placeholder.svg',
  'img/hero/moda.webp', 'img/hero/cocina.webp', 'img/hero/bazar.webp', 'img/catalog',
];
for (const file of publicFiles) {
  fs.cpSync(file, path.join('dist', file), { recursive: true });
}
for (const [dest, src] of Object.entries(assets)) {
  fs.cpSync(src, path.join('dist', dest));
}
console.log('Tienda lista en dist');

if (process.env.NETLIFY === 'true' && process.env.CONTEXT === 'production') {
  require('./verify-production.cjs')().catch(() => console.warn('No se pudieron verificar las integraciones.'));
}
