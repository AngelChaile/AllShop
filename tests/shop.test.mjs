import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { products } from '../js/products.js';
import { unitCents, totals } from '../js/pricing.mjs';
import { adapt, filterCatalog, projectUrl } from '../js/supabase-client.js';
import { changeQuantity, getCart, remaining } from '../js/storage.js';

test('El respaldo usa imágenes locales, identificadores únicos y precios válidos', () => {
  const rows = products.map(adapt);
  assert.equal(rows.length, new Set(rows.map(p => p.id)).size);
  for (const p of rows) {
    assert.ok(p.images.every(url => existsSync(url)));
    assert.ok(p.price > 0 && p.discount >= 0);
  }
});

test('Busca sin tildes, combina categorías, favoritos y precios', () => {
  const rows = products.map(adapt);
  const items = filterCatalog(rows, { query: 'SARTEN asas', category: 'bazar', offers: false });
  assert.deepEqual(items.map(p => p.id), [26]);
  assert.equal(filterCatalog(items, { offers: true }).length, 0);
  const saved = filterCatalog(rows, { favorites: new Set([20,22]), category: 'pasteleria', sort: 'menor' });
  assert.deepEqual(saved.map(p => p.id), [22,20]);
  assert.equal(filterCatalog(rows, { category: '1' }).length, 2);
});

test('Sin oferta usa el precio normal y aplica el cupón por unidad en centavos', () => {
  assert.equal(unitCents({ precio: '123.99', precio_oferta: null }), 12399);
  assert.equal(unitCents({ precio: 20, precio_oferta: 30 }), 2000);
  assert.throws(() => unitCents({ precio: -1 }));
  assert.deepEqual(totals([{ precio: 20, precio_oferta: 10.55, quantity: 2 }], 'FAMILIA'),
    { subtotal: 2110, discount: 210, total: 1900 });
});

test('Carrito heredado, límite de stock y recuperación de almacenamiento inválido', () => {
  const values = new Map([['cart', 'corrupto']]);
  globalThis.localStorage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  globalThis.window = new EventTarget();
  assert.deepEqual(getCart(), []);
  values.set('cart', JSON.stringify([{ id: 2, quantity: 1, precio: 999 }, { id: 1, quantity: -2 }]));
  const p = { id: 2, stock: 2 };
  assert.deepEqual(getCart(), [{ id: 2, quantity: 1 }]);
  assert.equal(remaining(p), 1);
  changeQuantity(2, 2);
  assert.equal(remaining(p), 0);
  changeQuantity(2, 0);
  assert.equal(remaining(p), 2);
});

test('La galería excluye rutas antiguas y mantiene las imágenes del catálogo y Storage', () => {
  const photo = projectUrl + '/storage/v1/object/public/productos/foto.webp';
  const imagenes = [photo, 'img/productos/ropa/buzoChampionNegro.webp', 'https://example.org/foto.webp'];
  assert.deepEqual(adapt({ ...products[0], imagenes }).images, [photo]);
  assert.deepEqual(adapt({ ...products[0], imagenes: [] }).images, ['img/placeholder.svg']);
});

test('Las páginas usan scripts locales y los del administrador tienen sintaxis válida', () => {
  for (const name of readdirSync('admin').filter(s => s.endsWith('.js'))) {
    new Script(readFileSync('admin/' + name, 'utf8'), { filename: name });
  }
  for (const root of ['.', 'admin']) {
    for (const name of readdirSync(root).filter(s => s.endsWith('.html'))) {
      const html = readFileSync(root + '/' + name, 'utf8');
      assert.doesNotMatch(html, /<script(?![^>]*\bsrc="[a-z][\w/.-]*\.js")|\son\w+\s*=/i, name);
    }
  }
});
