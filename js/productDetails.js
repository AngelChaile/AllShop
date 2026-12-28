import { catalog } from './supabase-client.js';
import { add, sync } from './menu.js';
import { getCart, remaining, read } from './storage.js';
import { esc, favorite, prices, renderGrid, empty, stepper, notice } from './ui.js';
import { icon } from './icons.js';

const detail = document.querySelector('#detail');

async function load() {
  const id = Number(new URLSearchParams(location.search).get('id') ?? read('selectedProduct', {})?.id);
  const { products, offline } = await catalog();
  const p = products.find(item => item.id === id);
  if (!p) {
    detail.innerHTML = empty('Producto no disponible', 'Revisá el enlace o buscá otro producto en la tienda.');
    return;
  }
  history.replaceState(null, '', '?id=' + p.id);
  document.title = p.nombre + ' | AllShop';
  document.querySelector('meta[name=description]').content = p.descripcion.slice(0, 155) || p.nombre;
  document.querySelector('.crumbs span').textContent = p.nombre;
  if (!offline) {
    const schema = document.createElement('script');
    schema.type = 'application/ld+json';
    schema.textContent = JSON.stringify({
      '@context': 'https://schema.org', '@type': 'Product', sku: String(p.id),
      name: p.nombre, description: p.descripcion, image: new URL(p.images[0], location.href).href,
      offers: { '@type': 'Offer', priceCurrency: 'ARS', price: p.price / 100, url: location.href,
        availability: 'https://schema.org/' + (p.stock ? 'InStock' : 'OutOfStock') }
    });
    document.head.append(schema);
  }
  const inquiry = encodeURIComponent(`Hola, quiero consultar por ${p.nombre}. ${location.href}`);
  detail.innerHTML = `
    <div class="gallery">
      <div class="picture"><img class="main-image" src="${esc(p.images[0])}" alt="${esc(p.nombre)}">${favorite(p)}</div>
      <div class="thumbnails">${p.images.length > 1 ? p.images.map((image, i) => `
        <button aria-label="Foto ${i+1}" aria-pressed="${i === 0}"><img src="${esc(image)}" alt="" loading="lazy"></button>`).join('') : ''}</div>
    </div>
    <div class="detail-copy">
      <a class="eyebrow" href="shop.html?categoria=${encodeURIComponent(p.slug)}">${esc(p.category)}</a>
      <h1>${esc(p.nombre)}</h1>
      <p>${esc(p.detalle)}</p>
      ${prices(p)}
      ${p.discount ? `<span class="saving">${p.discount}% de descuento</span>` : ''}
      <div id="notice"></div>
      <div id="buy"></div>
      <a class="more" href="https://wa.me/541161158649?text=${inquiry}" target="_blank" rel="noopener">${icon('chat')} Consultar por WhatsApp</a>
      ${p.descripcion ? `<details open><summary>Descripción</summary><p>${esc(p.descripcion)}</p></details>` : ''}
      <details><summary>Pagos y entregas</summary><p>Pagá con Mercado Pago o coordiná tu compra por WhatsApp. <a href="about.html#entregas">Ver puntos de entrega</a></p></details>
    </div>`;
  notice(offline);
  const thumbs = detail.querySelectorAll('.thumbnails button');
  thumbs.forEach((btn, i) => {
    btn.onclick = () => {
      const main = detail.querySelector('.main-image');
      main.src = p.images[i];
      main.alt = `${p.nombre}, foto ${i + 1}`;
      thumbs.forEach(el => el.setAttribute('aria-pressed', el === btn));
    };
  });

  function controls() {
    const max = remaining(p);
    const inCart = getCart().some(row => row.id === p.id);
    const buy = document.getElementById('buy');
    buy.innerHTML = `<p>${max ? `${max} disponible${max > 1 ? 's' : ''}${inCart ? ' para agregar' : ''}`
      : inCart ? 'Ya agregaste todas las unidades disponibles.' : 'Agotado'}</p>
      ${max ? `<div class="buy-row">${stepper(1, max, p.nombre)}
      <button class="btn" id="add">${icon('bag')} Agregar al carrito</button></div>` : ''}
      ${inCart ? '<a class="btn secondary" href="cart.html">Ver carrito</a>' : ''}`;
    if (!max) return;
    const input = buy.querySelector('input');
    const adjust = n => {
      input.value = Math.min(max, Math.max(1, Math.trunc(Number(input.value) || 1) + n));
      buy.querySelector('[data-step="-1"]').disabled = Number(input.value) === 1;
      buy.querySelector('[data-step="1"]').disabled = Number(input.value) === max;
    };
    buy.querySelectorAll('[data-step]').forEach(btn => { btn.onclick = () => adjust(Number(btn.dataset.step)); });
    input.onchange = () => adjust(0);
    buy.querySelector('#add').onclick = () => add(p, Number(input.value));
  }
  controls();
  sync();
  window.addEventListener('shop-change', e => { if (e.detail === 'cart') controls(); });
  window.addEventListener('storage', controls);
  window.addEventListener('pageshow', controls);
  const similar = products.filter(item => item.stock && item.id !== p.id && item.slug === p.slug);
  if (similar.length) {
    document.querySelector('#related').hidden = false;
    renderGrid(document.querySelector('#related .grid'), similar.slice(0, 4));
  }
}
load();
