import { catalog } from './supabase-client.js';
import { renderGrid, notice, empty } from './ui.js';

const hero = document.querySelector('.hero');
const dots = hero.querySelectorAll('.slides button');
const slides = [
  ['bazar', 'Bazar y hogar', 'Tu casa,<br>tu estilo', 'Todo para tu cocina, tu mesa y tus momentos.', 'Explorar bazar', 'bazar'],
  ['cocina', 'Pastelería', 'El placer<br>de cocinar', 'Moldes para preparar tus recetas favoritas.', 'Ver moldes', 'pasteleria'],
  ['moda', 'Ropa', 'Tu estilo,<br>tus reglas', 'Remeras Champion para todos los días.', 'Ver ropa', 'ropa'],
];
let active = 0;
function showSlide(index) {
  active = (index + slides.length) % slides.length;
  const [photo, section, title, copy, action, category] = slides[active];
  hero.className = 'hero ' + photo;
  hero.querySelector('.hero-photo').src = 'img/hero/' + photo + '.webp';
  hero.querySelector('#collection').textContent = section;
  hero.querySelector('h1').innerHTML = title + '<span>.</span>';
  hero.querySelector('p').textContent = copy;
  hero.querySelector('a').href = 'shop.html?categoria=' + category;
  hero.querySelector('a span').textContent = action;
  dots.forEach((btn, i) => btn.setAttribute('aria-pressed', i === active));
}

dots.forEach((btn, index) => { btn.onclick = () => showSlide(index); });
hero.querySelectorAll('.switch button').forEach((btn, i) => {
  btn.onclick = () => showSlide(active + (i ? 1 : -1));
});
let touchX;
hero.addEventListener('touchstart', event => { touchX = event.touches[0].clientX; }, { passive: true });
hero.addEventListener('touchend', event => {
  const dx = event.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 60) showSlide(active + (dx < 0 ? 1 : -1));
});

async function load() {
  const { products, offline } = await catalog();
  // Orden editorial dentro de los productos marcados como destacados.
  const selection = [31, 30, 14, 12, 22, 6, 19, 18];
  const rank = p => (p.featured ? 0 : 100) + (selection.includes(p.id) ? selection.indexOf(p.id) : 20);
  const available = products.filter(p => p.stock).sort((a, b) => rank(a) - rank(b));
  const grid = document.querySelector('#products');
  renderGrid(grid, available.slice(0, 8));
  if (!available.length) grid.innerHTML = empty('Pronto habrá más productos', 'Volvé a visitarnos para conocer las novedades.');
  notice(offline);
}
load();
