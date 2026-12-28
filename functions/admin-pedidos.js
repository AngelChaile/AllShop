const { admin } = require('../server/admin');
const { json } = require('../server/common');
exports.handler = admin(async (event, db) => {
  if (event.httpMethod !== 'GET') return json(405, {});
  const { data, error } = await db.from('pedidos').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return json(200, data);
});
