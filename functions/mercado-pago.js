const { randomUUID } = require('node:crypto');
const { database, json, parse } = require('../server/common');
const { mercadoPago, validate, quote } = require('../server/payments');

exports.handler = async event => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Método no permitido' });
  const input = parse(event);
  if (!validate(input)) return json(400, { error: 'Revisá el pedido y tus datos de entrega.' });
  if (!process.env.MP_ACCESS_TOKEN || !process.env.MP_WEBHOOK_SECRET) {
    return json(503, { error: 'Pagos temporalmente no disponibles.' });
  }
  try {
    const db = database();
    const { data, error } = await db.from('productos')
      .select('id,nombre,precio,precio_oferta,stock').in('id', input.items.map(row => row.id));
    if (error) throw error;
    const items = await quote(input, data);
    if (!items) return json(409, { error: 'Cambió el precio o la disponibilidad.' });

    const site = new URL(process.env.SHOP_URL || process.env.DEPLOY_PRIME_URL || process.env.URL ||
      'https://allshop1.netlify.app');
    if (site.protocol !== 'https:') throw new Error('URL inválida');
    const reference = randomUUID();
    const { name, email, address, phone, notes } = input.customer;
    // El pedido queda asociado a una referencia opaca antes de habilitar un cobro.
    const snapshot = { reference, items, total_cents: input.total, coupon: input.coupon || '',
      customer: { name, email, address, phone, notes } };
    const { error: insertError } = await db.from('allshop_checkouts').insert(snapshot);
    if (insertError) throw insertError;

    const preference = await mercadoPago('/checkout/preferences', {
      items, payer: { name, email }, external_reference: reference,
      notification_url: site.origin + '/.netlify/functions/webhook?source_news=webhooks',
      back_urls: {
        success: site.origin + '/pago-exitoso.html',
        failure: site.origin + '/pago-fallido.html',
        pending: site.origin + '/pago-pendiente.html'
      },
      auto_return: 'approved'
    });
    if (!preference.init_point) throw new Error('Preferencia no disponible');
    return json(200, { init_point: preference.init_point, reference });
  } catch (err) {
    console.error('No se pudo preparar la compra', err.code || err.name);
    return json(503, { error: 'No pudimos preparar el pago.' });
  }
};
