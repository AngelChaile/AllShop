const { admin } = require('../server/admin');
const { json, parse } = require('../server/common');

exports.handler = admin(async (event, db) => {
  const method = event.httpMethod;
  const table = db.from('categorias');
  if (method === 'GET') {
    const { data, error } = await table.select('*').order('nombre');
    if (error) throw error;
    return json(200, data);
  }
  if (method === 'DELETE') {
    const id = Number(event.queryStringParameters?.id);
    if (!Number.isInteger(id) || id < 1) return json(400, { error: 'ID inválido' });
    const { count, error } = await db.from('productos').select('id', { count: 'exact', head: true }).eq('categoria_id', id);
    if (error) throw error;
    if (count) return json(409, { error: `Hay ${count} productos en esta categoría.` });
    const result = await table.delete().eq('id', id);
    if (result.error) throw result.error;
    return json(200, { ok: true });
  }
  if (!['POST', 'PUT'].includes(method)) return json(405, {});
  const { id, nombre, slug, icono } = parse(event);
  if (typeof nombre !== 'string' || !nombre.trim() || (method === 'PUT' && !Number.isInteger(Number(id)))) {
    return json(400, { error: 'Revisá los datos de la categoría.' });
  }
  const category = { nombre: nombre.trim(), slug: String(slug || nombre).trim().toLowerCase().replace(/\s+/g, '-'), icono };
  const request = method === 'POST' ? table.insert(category) : table.update(category).eq('id', id);
  const { data, error } = await request.select().single();
  if (error) throw error;
  return json(method === 'POST' ? 201 : 200, data);
});
