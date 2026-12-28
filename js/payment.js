import './menu.js';
import { read, save, getCart } from './storage.js';
import { icon } from './icons.js';

async function verify() {
  const pending = read('pendingOrder', null);
  const reference = new URLSearchParams(location.search).get('external_reference');
  if (!reference || !pending || pending.reference !== reference) return;

  for (let attempt = 0; attempt < 5; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 2200));
    const response = await fetch('/.netlify/functions/payment-status', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference }), signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) return;
    const status = await response.json();
    if (!status.approved) continue;
    document.querySelector('.payment > span').innerHTML = icon('check');
    document.querySelector('h1').textContent = document.title = '¡Pago aprobado!';
    document.querySelector('.payment p').textContent = status.review
      ? 'Recibimos el pago. Contactanos para revisar la disponibilidad de tu pedido.'
      : 'Registramos tu pedido. Escribinos para coordinar la entrega.';
    if (read('pendingOrder', {})?.reference !== reference) return;
    if (JSON.stringify(getCart()) === JSON.stringify(pending.items)) {
      save('cart', []);
      save('coupon', '');
    }
    save('pendingOrder', null);
    return;
  }
}
verify().catch(() => { /* Se conserva el mensaje de verificación y el carrito. */ });
