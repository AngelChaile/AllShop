const { database, json, parse } = require('../server/common');
const { mercadoPago, isSigned } = require('../server/payments');

exports.handler = async event => {
  if (event.httpMethod !== 'POST') return json(405, {});
  const query = event.queryStringParameters || {};
  const body = parse(event);
  if ((query.type || body.type) !== 'payment') return json(200, { ignored: true });
  if (!process.env.MP_ACCESS_TOKEN || !process.env.MP_WEBHOOK_SECRET) return json(503, {});
  if (!isSigned(event, process.env.MP_WEBHOOK_SECRET)) return json(401, {});
  const id = query['data.id'];
  if (String(body.data?.id) !== id) return json(400, {});

  try {
    // Consultar el pago firmado, nunca confiar en un estado informado por el navegador.
    const payment = await mercadoPago('/v1/payments/' + id);
    if (String(payment.id) !== id) return json(400, {});
    if (payment.status !== 'approved') return json(200, { ignored: true });
    if (payment.currency_id !== 'ARS' || !payment.external_reference) {
      console.warn('Pago sin referencia de AllShop o moneda distinta', id);
      return json(200, { ignored: true });
    }
    const { data, error } = await database().rpc('confirmar_pago_allshop', {
      p_reference: payment.external_reference,
      p_payment_id: id,
      p_total_cents: Math.round(Number(payment.transaction_amount) * 100)
    });
    if (error) throw error;
    if (data === 'revision') console.warn('Pedido pagado pendiente de revisión de stock', id);
    return json(200, { received: true });
  } catch (err) {
    console.error('No se pudo registrar el pago', id, err.code || err.name);
    return json(503, { error: 'Reintentar notificación' });
  }
};
