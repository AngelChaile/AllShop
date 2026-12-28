const { randomUUID } = require('node:crypto');
const { admin } = require('../server/admin');
const { json, parse } = require('../server/common');

exports.handler = admin(async (event, db) => {
  if (event.httpMethod !== 'POST') return json(405, {});
  const extensions = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]);
  const ext = extensions.get(parse(event).type);
  if (!ext) return json(400, { error: 'Formato de archivo no válido' });
  const bucket = db.storage.from('productos');
  const path = randomUUID() + '.' + ext;
  const { data, error } = await bucket.createSignedUploadUrl(path);
  if (error) throw error;
  return json(200, { path, token: data.token, publicUrl: bucket.getPublicUrl(path).data.publicUrl });
});
