const { admin } = require('../server/admin');
const { json } = require('../server/common');
exports.handler = admin(async (event, db) => {
  if (event.httpMethod !== 'GET') return json(405, {});
  const count = table => db.from(table).select('id', { count: 'exact', head: true });
  const counts = await Promise.all([
    count('productos'), count('categorias'), count('pedidos').eq('estado', 'pendiente'),
    count('productos').lt('stock', 5)
  ]);
  const failed = counts.find(row => row.error);
  if (failed) throw failed.error;
  const [totalProductos, totalCategorias, pedidosPendientes, stockBajo] = counts.map(row => row.count);
  return json(200, { totalProductos, totalCategorias, pedidosPendientes, stockBajo });
});
