const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assets = require('./assets.cjs');
const policy = fs.readFileSync('netlify.toml', 'utf8').match(/Content-Security-Policy = "([^"]+)"/)[1];

const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
  webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', txt: 'text/plain' };
const port = Number(process.env.PORT || 4173);

// Vista previa local sin ejecutar funciones de cobro ni acceder a secretos.
http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  const file = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
  const type = types[path.extname(file).slice(1)];
  const source = assets[file.slice(1)] || '.' + file;
  if (type && /^\/(?:[\w-]+\.html|style\.css|(?:admin|fonts|js|img)\/[\w/-]+\.\w+)$/.test(file)
      && fs.statSync(source, { throwIfNoEntry: false })?.isFile()) {
    res.writeHead(200, { 'Content-Type': type, 'Content-Security-Policy': policy });
    return fs.createReadStream(source).pipe(res);
  }
  res.writeHead(404).end();
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
