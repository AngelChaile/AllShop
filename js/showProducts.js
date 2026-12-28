import { catalog, filterCatalog, matchesCategory } from './supabase-client.js';
import { renderGrid, notice, esc, empty } from './ui.js';
import { getFavorites } from './storage.js';

const params = new URLSearchParams(location.search);
const search = document.querySelector('#search-input');
const sort = document.querySelector('#sort');
const categories = document.querySelector('#categories');
const grid = document.querySelector('#products');
const favorites = params.has('favoritos');
const offers = params.has('ofertas');
const pageSize = 12;
let products = [];
let category = params.get('categoria') || '';
let page = Number(params.get('pagina')) || 1;
let ready = false;

search.value = params.get('q') || '';
sort.value = params.get('orden') || '';
if (sort.selectedIndex < 0) sort.value = '';
const heading = favorites ? 'Mis favoritos' : offers ? 'Ofertas' : 'Tienda';
document.querySelector('h1').textContent = heading;
document.title = heading + ' | AllShop';

function updateParam(name, value) {
  if (value) params.set(name, value);
  else params.delete(name);
}

function render() {
  if (!ready) return;
  const query = search.value.trim();
  const saved = favorites && getFavorites();
  const result = filterCatalog(products, { category, query, offers, favorites: saved, sort: sort.value });
  const pages = Math.ceil(result.length / pageSize);
  if (!Number.isInteger(page) || page > pages || page < 1) page = 1;
  updateParam('q', query);
  updateParam('categoria', category);
  updateParam('orden', sort.value);
  updateParam('pagina', page > 1 ? page : '');
  history.replaceState(null, '', location.pathname + (params.size ? '?' + params : ''));
  categories.querySelectorAll('button').forEach(btn => btn.setAttribute('aria-pressed', btn.value === category));
  document.getElementById('results').textContent = `${result.length} producto${result.length === 1 ? '' : 's'}${query ? ` para “${query}”` : ''}`;
  document.getElementById('reset').hidden = !params.size;
  renderGrid(grid, result.slice((page - 1) * pageSize, page * pageSize));
  if (!result.length) {
    grid.innerHTML = favorites && !saved.size
      ? empty('Todavía no guardaste favoritos', 'Tocá el corazón de un producto para encontrarlo acá.', 'Ver productos', 'heart')
      : empty('Sin resultados', 'Probá con otra palabra o cambiá la categoría.', 'Ver todos los productos', 'search');
  }
  const pagination = document.querySelector('#pagination');
  pagination.innerHTML = pages < 2 ? '' : Array.from({ length: pages }, (_, i) =>
    `<button ${page === i + 1 ? 'aria-current="page"' : ''} aria-label="Página ${i + 1}">${i + 1}</button>`).join('');
  pagination.onclick = event => {
    if (event.target.matches('button')) {
      page = Number(event.target.textContent);
      render();
      document.querySelector('h1').scrollIntoView({ block: 'center' });
    }
  };
}

function resetPage() {
  page = 1;
  render();
}
search.form.onsubmit = event => { event.preventDefault(); resetPage(); };
search.oninput = sort.onchange = resetPage;
categories.onclick = event => {
  const btn = event.target.closest('button');
  if (btn) {
    category = btn.value;
    resetPage();
  }
};
if (favorites) {
  window.addEventListener('shop-change', e => { if (e.detail === 'favorites') render(); });
  window.addEventListener('storage', render);
  window.addEventListener('pageshow', render);
}

async function load() {
  const data = await catalog();
  products = data.products.filter(p => p.stock || favorites);
  const unique = new Map(products.map(p => [p.slug, p.category]));
  if (category) category = products.find(p => matchesCategory(p, category))?.slug || '';
  categories.innerHTML = '<button value="">Todos</button>' + [...unique].map(([slug, label]) =>
    `<button value="${esc(slug)}">${esc(label)}</button>`).join('');
  ready = true;
  render();
  notice(data.offline);
}
load();
