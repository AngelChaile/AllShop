const { createHmac, timingSafeEqual, randomUUID } = require('node:crypto');
const { database, json } = require('./common');

const lifetime = 8 * 60 * 60;
const cookieName = '__Host-allshop';
function sign(value) {
  return createHmac('sha256', process.env.ADMIN_TOKEN).update(value).digest('base64url');
}

function sessionCookie(logout = false) {
  let token = '';
  if (!logout) {
    const payload = `${Date.now() + lifetime * 1000}.${randomUUID()}`;
    token = payload + '.' + sign(payload);
  }
  return `${cookieName}=${token}; Path=/; Max-Age=${logout ? 0 : lifetime}; Secure; HttpOnly; SameSite=Strict`;
}

function authorized(event) {
  if (!process.env.ADMIN_TOKEN) return false;
  const cookie = event.headers?.cookie?.split(';').map(s => s.trim()).find(s => s.startsWith(cookieName + '='));
  if (!cookie) return false;
  const [expires, nonce, digest, extra] = cookie.slice(cookieName.length + 1).split('.');
  if (extra !== undefined || !nonce || !(Number(expires) > Date.now()) || !digest) return false;
  const provided = Buffer.from(digest);
  const expected = Buffer.from(sign(expires + '.' + nonce));
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

function admin(handler) {
  return async event => {
    if (!authorized(event)) return json(401, { error: 'Iniciá sesión para continuar.' });
    try {
      return await handler(event, database());
    } catch (error) {
      console.error('Error de administración', error.code || error.name);
      return json(500, { error: 'No se pudo completar la operación.' });
    }
  };
}

module.exports = { admin, authorized, sessionCookie };
