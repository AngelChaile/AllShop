const { admin } = require('../server/admin');
const { json, parse } = require('../server/common');

exports.handler = admin(async (event, db) => {
  const method = event.httpMethod;
  const table = db.from('productos');
  if (method === 'GET') {
    const { data, error } = await table.select('*,categorias(nombre,slug)').order('id', { ascending: false });
    if (error) throw error;
    return json(200, data);
  }
  if (method === 'DELETE') {
    const id = Number(event.queryStringParameters?.id);
    if (!Number.isInteger(id) || id < 1) return json(400, { error: 'ID inválido' });
    const { error } = await table.delete().eq('id', id);
    if (error) throw error;
    return json(200, { ok: true });
  }
  if (!['POST', 'PUT'].includes(method)) return json(405, {});
  const { id, nombre, detalle, descripcion, precio, precio_oferta, stock,
    categoria_id, destacado, imagenes = [] } = parse(event);
  const photoPrefix = new URL('/storage/v1/object/public/productos/', process.env.SUPABASE_URL).href;
  if (typeof nombre !== 'string' || !nombre.trim() || !Number.isFinite(precio) || precio <= 0 ||
      !Number.isFinite(precio_oferta) || precio_oferta <= 0 || precio_oferta > precio ||
      !Number.isInteger(stock) || stock < 0 || !Array.isArray(imagenes) ||
      imagenes.some(url => typeof url !== 'string' || !url.startsWith(photoPrefix)) ||
      (method === 'PUT' && !Number.isInteger(Number(id)))) {
    return json(400, { error: 'Revisá nombre, precios, stock e imágenes. La oferta no puede superar el precio original.' });
  }
  const product = { nombre: nombre.trim(), detalle, descripcion, precio, precio_oferta, stock, categoria_id, destacado, imagenes };
  const request = method === 'POST' ? table.insert(product) : table.update(product).eq('id', id);
  const { data, error } = await request.select().single();
  if (error) throw error;
  return json(method === 'POST' ? 201 : 200, data);
});
