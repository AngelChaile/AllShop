const { database, json, parse } = require('../server/common');

exports.handler = async event => {
  if (event.httpMethod !== 'POST') return json(405, {});
  const { reference } = parse(event);
  if (typeof reference !== 'string' || !/^[a-f\d-]{36}$/i.test(reference)) return json(400, {});
  try {
    const { data, error } = await database().from('allshop_checkouts')
      .select('payment_id,revision').eq('reference', reference).maybeSingle();
    if (error) throw error;
    return json(200, { approved: Boolean(data?.payment_id), review: Boolean(data?.revision) });
  } catch {
    return json(503, {});
  }
};
