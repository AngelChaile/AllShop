const { json, parse } = require('../server/common');
const { sessionCookie, authorized } = require('../server/admin');

exports.handler = async event => {
  if (event.httpMethod === 'DELETE') return json(200, {}, { 'Set-Cookie': sessionCookie(true) });
  if (event.httpMethod === 'GET') return json(authorized(event) ? 200 : 401, {});
  if (event.httpMethod !== 'POST') return json(405, {});
  if (!process.env.ADMIN_PASS || !process.env.ADMIN_TOKEN) return json(503, { error: 'Falta configurar el acceso.' });
  const { username, password } = parse(event);
  if (username !== (process.env.ADMIN_USER || 'admin') || password !== process.env.ADMIN_PASS) {
    return json(401, { error: 'Usuario o contraseña incorrectos' });
  }
  return json(200, { ok: true }, { 'Set-Cookie': sessionCookie() });
};
