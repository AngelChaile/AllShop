const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { quote, validate, isSigned } = require('../server/payments');
const { authorized } = require('../server/admin');
const login = require('../functions/admin-login').handler;
const input = {
  items: [{ id: 31, quantity: 2, precioOferta: 1 }],
  total: 4500000, coupon: 'FAMILIA',
  customer: { name: 'Persona de prueba', email: 'test@example.org', address: 'Morón', phone: '1112345678' },
};
const products = [{ id: 31, nombre: 'Mate', stock: 2, precio: 41000, precio_oferta: 25000 }];

test('Ignora precios del navegador y rechaza diferencias de stock y total', async () => {
  assert.equal(validate(input), true);
  const result = await quote(input, products);
  assert.equal(result[0].unit_price, 22500);
  assert.equal(result[0].quantity, 2);
  assert.equal(await quote({ ...input, total: 2 }, products), null);
  assert.equal(await quote(input, [{ ...products[0], stock: 1 }]), null);
  assert.equal(await quote(input, []), null);
});

test('Rechaza cantidades inválidas, duplicados, cupones desconocidos y datos incompletos', () => {
  for (const quantity of [0, -1, 0.5, '3', null]) {
    assert.equal(validate({ ...input, items: [{ id: 1, quantity }] }), false);
  }
  assert.equal(validate({ ...input, items: [...input.items, ...input.items] }), false);
  assert.equal(validate({ ...input, coupon: 'INVALIDO' }), false);
  assert.equal(validate({ ...input, customer: {} }), false);
});

test('Solo acepta notificaciones válidas del pago firmado', async () => {
  const secret = 'testing-only';
  process.env.MP_WEBHOOK_SECRET = secret;
  process.env.MP_ACCESS_TOKEN = 'testing-only';
  const hash = createHmac('sha256', secret).update('id:123;request-id:abc;ts:100;').digest('hex');
  const event = {
    httpMethod: 'POST', queryStringParameters: { 'data.id': '123', type: 'payment' },
    headers: { 'x-request-id': 'abc', 'x-signature': 'ts=100,v1=' + hash },
    body: JSON.stringify({ data: { id: '999' } })
  };
  assert.equal(isSigned(event, secret), true);
  assert.equal(isSigned(event, 'other'), false);
  assert.equal(isSigned({ ...event, headers: {} }, secret), false);
  assert.equal((await require('../functions/webhook').handler(event)).statusCode, 400);
});

test('Sesión administrativa con caducidad y sin devolver el secreto', async () => {
  process.env.ADMIN_PASS = 'test-password';
  process.env.ADMIN_TOKEN = 'test-secret';
  process.env.ADMIN_USER = 'prueba';
  const body = JSON.stringify({ username: 'prueba', password: 'test-password' });
  const response = await login({ httpMethod: 'POST', body });
  assert.equal(response.statusCode, 200);
  assert.ok(!JSON.stringify(response).includes(process.env.ADMIN_TOKEN));
  const cookie = response.headers['Set-Cookie'];
  assert.match(cookie, /Secure; HttpOnly; SameSite=Strict/);
  assert.ok(authorized({ headers: { cookie } }));
  const [prefix] = cookie.split(';');
  const [name, session] = prefix.split('=');
  const payload = session.slice(0, session.lastIndexOf('.'));
  const legacyDigest = createHmac('sha256', process.env.ADMIN_TOKEN).update(payload).digest('base64url');
  assert.equal(authorized({ headers: { cookie: name + '=' + payload + '.' + legacyDigest } }), false);
  assert.equal(authorized({ headers: {} }), false);
  assert.ok(!authorized({ headers: { cookie: cookie.replace(/=\d+\./, '=0.') } }));
  assert.equal((await require('../functions/admin-pedidos').handler({ headers: {} })).statusCode, 401);
  assert.equal((await login({ httpMethod: 'POST', body: '{}' })).statusCode, 401);
});

test('Las funciones de Netlify comparten referencia, importe y confirmación con servicios simulados', async t => {
  Object.assign(process.env, {
    SUPABASE_URL: 'https://db.example.org', SUPABASE_KEY: 'fake',
    MP_ACCESS_TOKEN: 'fake', MP_WEBHOOK_SECRET: 'fake', SHOP_URL: 'https://shop.example.org'
  });
  let snapshot;
  let preference;
  let result;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = new URL(url).pathname;
    const request = options.body ? JSON.parse(options.body) : {};
    if (path === '/rest/v1/productos') return Response.json(products);
    if (path === '/rest/v1/allshop_checkouts' && options.method === 'POST') {
      snapshot = request;
      return new Response(null, { status: 201 });
    }
    if (path === '/checkout/preferences') {
      preference = request;
      return Response.json({ init_point: 'https://www.mercadopago.com.ar/checkout/test' });
    }
    if (path === '/v1/payments/123') {
      return Response.json({ id: 123, status: 'approved', currency_id: 'ARS', transaction_amount: 45000,
        external_reference: snapshot.reference });
    }
    if (path === '/rest/v1/rpc/confirmar_pago_allshop') {
      result = request;
      return Response.json('pagado');
    }
    if (path === '/rest/v1/allshop_checkouts') return Response.json([{ payment_id: '123', revision: false }]);
    throw new Error('Solicitud no prevista en la prueba');
  });
  const post = body => ({ httpMethod: 'POST', body: JSON.stringify(body) });
  const response = await require('../functions/mercado-pago').handler(post(input));
  assert.equal(response.statusCode, 200);
  const { reference } = JSON.parse(response.body);
  assert.equal(preference.external_reference, reference);
  assert.equal(snapshot.reference, reference);
  assert.equal(snapshot.total_cents, 4500000);
  assert.equal(preference.items[0].unit_price, 22500);
  assert.equal(preference.back_urls.success, 'https://shop.example.org/pago-exitoso.html');
  const hash = createHmac('sha256', 'fake').update('id:123;request-id:abc;ts:100;').digest('hex');
  const ack = await require('../functions/webhook').handler({
    ...post({ data: { id: '123' }, type: 'payment' }),
    queryStringParameters: { 'data.id': '123' },
    headers: { 'x-request-id': 'abc', 'x-signature': 'ts=100,v1=' + hash }
  });
  assert.equal(ack.statusCode, 200);
  assert.deepEqual(result, { p_reference: reference, p_payment_id: '123', p_total_cents: 4500000 });
  const confirmation = await require('../functions/payment-status').handler(post({ reference }));
  assert.deepEqual(JSON.parse(confirmation.body), { approved: true, review: false });
});
