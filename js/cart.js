import { catalog } from './supabase-client.js';
import { getCart, save, read, changeQuantity } from './storage.js';
import { esc, money, stepper, notice, empty } from './ui.js';
import { icon } from './icons.js';
import { toast } from './menu.js';
import { totals } from './pricing.mjs';

const cart = document.getElementById('cart');
const modal = document.getElementById('checkout');
const form = document.getElementById('customer');
const error = document.getElementById('checkout-error');
let products;
let offline;
let checkout;

function render() {
  const items = getCart();
  notice(offline && items.length);
  if (!items.length) {
    cart.onclick = cart.onchange = null;
    cart.innerHTML = empty('Tu carrito está vacío', 'Explorá la tienda y agregá los productos que te gusten.');
    return;
  }
  const coupon = read('coupon', '') === 'FAMILIA' ? 'FAMILIA' : '';
  const lines = items.map(row => ({ ...products.find(p => p.id === row.id), ...row }));
  const valid = lines.every(line => line.stock >= line.quantity);
  const { subtotal, discount, total } = totals(lines.filter(p => p.stock >= p.quantity), coupon);
  const message = [
    'Hola, quiero confirmar precio y disponibilidad de este pedido:',
    ...lines.map(p => `• ${p.quantity} × ${p.nombre} (#${p.id}) — ${money(p.price * p.quantity)}`),
    coupon && `Cupón ${coupon}: −${money(discount)}`,
    `Total de productos: ${money(total)}`
  ].filter(Boolean).join('\n');
  cart.innerHTML = `
    <div class="lines">
      ${lines.map(p => `
        <article class="line">
          ${p.images ? `<a class="line-image" href="productDetails.html?id=${p.id}"><img src="${esc(p.images[0])}" alt="${esc(p.nombre)}"></a>` : icon('box', 40)}
          <div>
            <h2>${p.nombre ? `<a href="productDetails.html?id=${p.id}">${esc(p.nombre)}</a>` : `Producto #${p.id}`}</h2>
            <p>${p.stock ? `${money(p.price)} por unidad` : 'No disponible. Quitalo para continuar.'}</p>
            ${p.stock ? stepper(p.quantity, p.stock, p.nombre, p.id) : ''}
            ${p.stock && p.quantity > p.stock ? `<p class="warning">Ajustá a ${p.stock} unidades como máximo.</p>` : ''}
          </div>
          <div class="line-total">
            <button class="circle" data-remove="${p.id}" aria-label="Quitar ${esc(p.nombre || p.id)} del carrito">${icon('trash', 20)}</button>
            <strong>${p.stock >= p.quantity ? money(p.price * p.quantity) : '—'}</strong>
          </div>
        </article>`).join('')}
    </div>
    <section class="panel summary">
      <h2>Resumen del pedido</h2>
      <p>Subtotal <span>${money(subtotal)}</span></p>
      ${coupon ? `<p class="saving">${coupon} (10%) <span>−${money(discount)}</span></p><button id="remove-coupon">Quitar cupón</button>` :
      `<form id="coupon"><input aria-label="Código de descuento" required maxlength="32" placeholder="Código de descuento"><button>Aplicar</button></form>`}
      <p class="total">Total <span>${money(total)}</span></p>
      <small>Precios en pesos argentinos. <a href="about.html#entregas">Entrega a coordinar</a>.</small>
      ${!valid ? '<p class="warning">Revisá los artículos sin stock antes de continuar.</p>' : `
        <button class="btn" id="pay" ${offline ? 'disabled' : ''}>${icon('card')} Pagar con Mercado Pago</button>
        <a class="btn secondary" href="https://wa.me/541161158649?text=${encodeURIComponent(message)}" rel="noopener" target="_blank">${icon('chat')} Pedir por WhatsApp</a>`}
    </section>`;

  function update(input, step = 0) {
    const id = Number(input.parentElement.dataset.id);
    const max = Number(input.max);
    const requested = Math.trunc(Number(input.value) || 1) + step;
    const qty = Math.max(1, Math.min(requested, max));
    if (qty !== requested) toast(`La cantidad debe estar entre 1 y ${max}.`);
    changeQuantity(id, qty);
    render();
    const group = cart.querySelector(`[data-id="${id}"]`);
    const button = group?.querySelector(`[data-step="${step}"]:enabled`);
    (button || group?.querySelector('input'))?.focus({ preventScroll: true });
  }
  cart.onchange = event => {
    if (event.target.matches('.stepper input')) update(event.target);
  };
  cart.onclick = event => {
    const btn = event.target.closest('button');
    if (!btn) return;
    if (btn.dataset.step) update(btn.parentElement.querySelector('input'), Number(btn.dataset.step));
    if (btn.dataset.remove) {
      changeQuantity(Number(btn.dataset.remove), 0);
      render();
    }
    if (btn.id === 'remove-coupon') {
      save('coupon', '');
      render();
    }
    if (btn.id === 'pay' && valid && !offline) {
      checkout = { items, coupon, total };
      error.textContent = '';
      form.querySelector('button').textContent = `Pagar ${money(total)} con Mercado Pago`;
      modal.showModal();
    }
  };
  const code = cart.querySelector('#coupon');
  if (code) code.onsubmit = event => {
    event.preventDefault();
    if (code.querySelector('input').value.trim().toUpperCase() !== 'FAMILIA') return toast('El cupón no es válido.');
    save('coupon', 'FAMILIA');
    render();
  };
}

modal.querySelector('.close').onclick = () => modal.close();
form.onsubmit = async event => {
  event.preventDefault();
  const customer = Object.fromEntries(new FormData(form));
  const submit = form.querySelector('button');
  if (!/^\d{8,15}$/.test(customer.phone.replace(/[\s()+-]/g, ''))) {
    error.textContent = 'Ingresá un teléfono válido con código de área.';
    return;
  }
  submit.disabled = true;
  error.textContent = 'Preparando el pago…';
  const attempt = checkout;
  try {
    const response = await fetch('/.netlify/functions/mercado-pago', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...attempt, customer }), signal: AbortSignal.timeout(15000)
    });
    if (response.status === 409) {
      modal.close();
      await load();
      toast('Cambió el stock o el precio. Revisá tu carrito.');
      return;
    }
    if (!response.ok) throw new Error();
    const data = await response.json();
    const url = new URL(data.init_point);
    if (url.protocol !== 'https:' || !/^(www|sandbox)\.mercadopago\.com(\.ar)?$/.test(url.hostname)) throw new Error();
    if (!modal.open || attempt !== checkout) return;
    save('pendingOrder', { ...attempt, reference: data.reference });
    location.assign(url);
  } catch {
    error.textContent = 'No pudimos iniciar el pago. Volvé a intentar o coordiná la compra por WhatsApp.';
  } finally {
    submit.disabled = false;
  }
};

async function load() {
  ({ products, offline } = await catalog());

  render();
}
window.addEventListener('storage', event => {
  if (['cart', 'coupon', null].includes(event.key) && products) {
    modal.close();
    render();
  }
});
window.addEventListener('pageshow', event => { if (event.persisted) { modal.close(); load(); } });
load();
