const { createHmac, timingSafeEqual } = require('node:crypto');

async function mercadoPago(path, body) {
  const response = await fetch('https://api.mercadopago.com' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + process.env.MP_ACCESS_TOKEN,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8500)
  });
  if (!response.ok) throw new Error('Mercado Pago no disponible');
  return response.json();
}

function validate(input) {
  const { customer, items, total, coupon = '' } = input;
  if (!['', 'FAMILIA'].includes(coupon) || !Number.isSafeInteger(total) || total < 1) return false;
  if (!Array.isArray(items) || !items.length || items.length > 100) return false;
  const positive = value => Number.isSafeInteger(value) && value > 0 && value <= 2147483647;
  if (items.some(item => !positive(item?.id) || !positive(item?.quantity))) return false;
  if (new Set(items.map(item => item.id)).size !== items.length) return false;
  const valid = (value, max) => typeof value === 'string' && value.trim() && value.length <= max;
  return Boolean(valid(customer?.name, 100) && valid(customer.email, 180) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email) &&
    valid(customer.phone, 25) && /^\d{8,15}$/.test(customer.phone.replace(/[\s()+-]/g, '')) &&
    valid(customer.address, 180) && (customer.notes == null ||
      (typeof customer.notes === 'string' && customer.notes.length <= 300)));
}

async function quote(input, products) {
  const { unitCents } = await import('../js/pricing.mjs');
  let total = 0;
  const items = [];
  for (const { id, quantity } of input.items) {
    const product = products.find(p => p.id === id);
    if (!product || product.stock < quantity || !(product.precio > 0)) return null;
    const cents = unitCents(product, input.coupon);
    total += cents * quantity;
    items.push({ id: String(id), title: product.nombre.slice(0, 255), unit_price: cents / 100,
      currency_id: 'ARS', quantity });
  }
  if (total !== input.total) return null;
  return items;
}

function isSigned(event, secret) {
  const id = event.queryStringParameters?.['data.id'];
  const requestId = event.headers?.['x-request-id'];
  const signature = event.headers?.['x-signature'];
  if (!secret || !requestId || !signature || !/^\d+$/.test(id)) return false;
  const parts = Object.fromEntries(signature.split(',').map(part => part.trim().split('=')));
  if (!/^\d+$/.test(parts.ts) || !/^[a-f0-9]{64}$/i.test(parts.v1)) return false;
  const manifest = `id:${id};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest();
  return timingSafeEqual(expected, Buffer.from(parts.v1, 'hex'));
}

module.exports = { mercadoPago, validate, quote, isSigned };
