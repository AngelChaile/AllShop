import { icon } from './icons.js';
import { getCart, getFavorites, save, remaining, changeQuantity } from './storage.js';

const navItems = [
  ['inicio', 'Inicio', 'index.html'],
  ['tienda', 'Tienda', 'shop.html'],
  ['ofertas', 'Ofertas', 'shop.html?ofertas=1'],
  ['nosotros', 'Nosotros', 'about.html'],
  ['contacto', 'Contacto', 'contact.html'],
];
const params = new URLSearchParams(location.search);
const current = params.has('ofertas') ? 'ofertas' : document.body.dataset.page;
const links = navItems.map(([id, label, url]) =>
  `<a href="${url}" ${id === current ? 'aria-current="page"' : ''}>${label}</a>`).join('');
const brand = `<a class="brand" href="index.html" aria-label="AllShop, inicio"><img src="img/brand.svg" alt="" width="40" height="40">AllShop</a>`;

document.getElementById('header').innerHTML = `
  <a href="about.html#entregas" class="announcement">${icon('truck', 17)} Entregas en Zona Oeste <span>·</span> Coordiná por WhatsApp</a>
  <div class="topbar wrap">
    <button class="menu-toggle" aria-controls="navigation" aria-label="Menú" aria-expanded="false">${icon('menu')}</button>
    ${brand}
    <nav aria-label="Principal" id="navigation">${links}</nav>
    <form class="search" action="shop.html" role="search">
      <button aria-label="Buscar">${icon('search', 20)}</button>
      <input id="search-input" type="search" name="q" placeholder="Buscar productos..." aria-label="Buscar productos" maxlength="100" autocomplete="off">
    </form>
    <div class="actions">
      <a href="shop.html?favoritos=1" aria-label="Favoritos" title="Favoritos">${icon('heart', 25)}<span id="saved" hidden></span></a>
      <a href="cart.html" aria-label="Carrito" title="Carrito">${icon('bag', 26)}<span id="count">0</span></a>
    </div>
  </div>`;
document.querySelector('footer').innerHTML = `
  <div class="wrap">
    <div class="footer-content">
      <div>${brand}<p>Tu tienda online en Zona Oeste.</p></div>
      <nav aria-label="Pie de página"><h2>AllShop</h2>${links}</nav>
      <div><h2>Ayuda</h2><a href="about.html#pagos">Medios de pago</a><a href="about.html#entregas">Puntos de entrega</a>
        <a href="shop.html?favoritos=1">Mis favoritos</a><button id="chat">Chat en línea</button></div>
      <div><h2>Contacto</h2><a href="https://wa.me/541161158649" target="_blank" rel="noopener">+54 11 6115-8649</a>
        <p>Lunes a sábados de 10 a 18 h</p><p>Morón, Buenos Aires</p></div>
    </div>
    <div class="credit">© ${new Date().getFullYear()} AllShop <a href="https://angelchaile.github.io/Portafolio/">Desarrollado por Ángel Chaile</a></div>
  </div>`;
document.body.insertAdjacentHTML('beforeend', '<div role="status" id="toast"></div>');
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });

const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('#navigation');
function setMenu(open) {
  toggle.setAttribute('aria-expanded', open);
  toggle.innerHTML = icon(open ? 'close' : 'menu');
  nav.classList.toggle('open', open);
}
toggle.onclick = () => setMenu(!nav.classList.contains('open'));
document.addEventListener('click', event => {
  if (!event.target.closest('.menu-toggle, #navigation') && nav.classList.contains('open')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    toggle.focus();
  }
});

const chat = document.getElementById('chat');
chat.onclick = () => {
  if (window.Tawk_API?.maximize) return window.Tawk_API.maximize();
  chat.disabled = true;
  chat.textContent = 'Conectando…';
  function reset() {
    chat.disabled = false;
    chat.textContent = 'Chat en línea';
  }
  const timeout = setTimeout(() => {
    reset();
    toast('El chat no responde. Escribinos por WhatsApp.');
  }, 9000);
  window.Tawk_API = { onLoad() {
    clearTimeout(timeout);
    reset();
    window.Tawk_API.maximize();
  } };
  const script = document.createElement('script');
  script.src = 'https://embed.tawk.to/6727bfa42480f5b4f5981ce4/1ibpk96mf';
  script.crossOrigin = 'anonymous';
  document.head.append(script);
};

let toastTimer;
export function toast(message, cart = false) {
  const el = document.getElementById('toast');
  clearTimeout(toastTimer);
  el.textContent = message;
  if (cart) el.insertAdjacentHTML('beforeend', '<a href="cart.html">Ver carrito</a>');
  toastTimer = setTimeout(() => el.replaceChildren(), 3600);
}

export function sync() {
  const cart = getCart();
  const favorites = getFavorites();
  const count = document.querySelector('#count');
  const saved = document.querySelector('#saved');
  count.textContent = cart.reduce((sum, row) => sum + row.quantity, 0);
  count.parentElement.setAttribute('aria-label', `Carrito, ${count.textContent} unidades`);
  saved.textContent = favorites.size;
  saved.hidden = !favorites.size;
  saved.parentElement.setAttribute('aria-label', 'Favoritos, ' + favorites.size);
  document.querySelectorAll('[data-fav]').forEach(btn => {
    btn.setAttribute('aria-pressed', favorites.has(Number(btn.dataset.fav)));
  });
  document.querySelectorAll('[data-add]').forEach(btn => {
    const full = (cart.find(item => item.id === Number(btn.dataset.add))?.quantity || 0) >= Number(btn.dataset.stock);
    btn.disabled = full;
    btn.title = full ? 'Ya tenés todo el stock en el carrito' : 'Agregar al carrito';
    btn.innerHTML = icon(full ? 'check' : 'plus', 21);
  });
}

export function add(product, quantity = 1) {
  const available = remaining(product);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > available) {
    toast('Revisá la cantidad disponible.');
    return;
  }
  if (changeQuantity(product.id, product.stock - available + quantity)) {
    toast('Agregado al carrito', true);
  }
}

document.addEventListener('click', event => {
  const btn = event.target.closest('[data-fav]');
  if (!btn) return;
  const favorites = getFavorites();
  const id = Number(btn.dataset.fav);
  const removed = favorites.delete(id);
  if (!removed) favorites.add(id);
  if (save('favorites', [...favorites])) toast(removed ? 'Quitado de favoritos' : 'Guardado en favoritos');
});
window.addEventListener('shop-change', sync);
window.addEventListener('storage', sync);
window.addEventListener('pageshow', sync);
window.addEventListener('storage-error', () => toast('Habilitá el almacenamiento del navegador para guardar los cambios.'));
sync();

