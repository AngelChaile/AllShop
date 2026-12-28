import { add, sync } from './menu.js';
import { icon } from './icons.js';

export function esc(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function money(cents) {
  return (cents / 100).toLocaleString('es-AR', {
    currency: 'ARS', style: 'currency', minimumFractionDigits: cents % 100 ? 2 : 0,
  });
}

export function favorite(p) {
  return `<button class="circle favorite" aria-label="Favorito, ${esc(p.nombre)}" data-fav="${p.id}">${icon('heart', 20)}</button>`;
}

export function prices(p) {
  return `<div class="prices"><strong>${money(p.price)}</strong>${p.discount ? `<del>${money(p.precio * 100)}</del>` : ''}</div>`;
}

export function renderGrid(container, products) {
  container.setAttribute('aria-busy', 'false');
  container.innerHTML = products.map((p, index) => `
    <article class="product">
      <a href="productDetails.html?id=${p.id}">
        <div class="picture">
          <img src="${esc(p.images[0])}" alt="" loading="${index < 4 ? 'eager' : 'lazy'}" decoding="async">
          ${!p.stock ? '<span class="badge out">Agotado</span>' : p.discount ? `<span class="badge">−${p.discount}%</span>` : ''}
        </div>
        <div class="product-body">
          <p>${esc(p.detalle || p.category)}</p>
          <h3>${esc(p.nombre)}</h3>
          ${prices(p)}
        </div>
      </a>
      ${favorite(p)}
      ${p.stock ? `<button class="circle quick" data-stock="${p.stock}" data-add="${p.id}" aria-label="Agregar ${esc(p.nombre)} al carrito"></button>` : ''}
    </article>`).join('');
  container.onclick = event => {
    const btn = event.target.closest('[data-add]');
    if (btn) add(products.find(p => p.id === Number(btn.dataset.add)));
  };
  sync();
}

export function stepper(quantity, stock, label, id = '') {
  return `<div class="stepper" data-id="${id}">
    <button aria-label="Quitar una unidad de ${esc(label)}" data-step="-1" ${quantity <= 1 ? 'disabled' : ''}>${icon('minus', 17)}</button>
    <input aria-label="Cantidad de ${esc(label)}" type="number" inputmode="numeric" min="1" max="${stock}" value="${quantity}">
    <button aria-label="Sumar una unidad de ${esc(label)}" data-step="1" ${quantity >= stock ? 'disabled' : ''}>${icon('plus', 17)}</button>
  </div>`;
}

export function notice(offline) {
  const el = document.querySelector('#notice');
  el.innerHTML = offline ? `<p class="notice">Catálogo de respaldo. Confirmá precios y stock por WhatsApp. <button>Reintentar conexión</button></p>` : '';
  if (offline) el.querySelector('button').onclick = () => location.reload();
}

export function empty(title, copy, action = 'Explorar tienda', image = 'bag') {
  return `<div class="empty">${icon(image, 42)}<h2>${title}</h2><p>${copy}</p>
    <a class="btn" href="shop.html">${action} ${icon('arrow', 18)}</a></div>`;
}

document.addEventListener('error', event => {
  if (event.target instanceof HTMLImageElement && !event.target.src.endsWith('placeholder.svg')) {
    event.target.src = 'img/placeholder.svg';
    event.target.alt = 'Imagen no disponible';
  }
}, true);
