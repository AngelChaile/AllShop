const { createClient } = require('@supabase/supabase-js');

function database() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;
  return createClient(process.env.SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

function json(statusCode, data, headers = {}) {
  return { statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
    body: JSON.stringify(data) };
}

function parse(event) {
  try {
    return JSON.parse(event.body) || {};
  } catch {
    return {};
  }
}

module.exports = { database, json, parse };
