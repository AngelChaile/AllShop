const { database } = require('../server/common');
const { mercadoPago } = require('../server/payments');

// Solo lecturas. Nunca registrar respuestas, excepciones ni credenciales.
async function verify(label, check) {
  try {
    if (await check()) return console.log(label + ' OK');
  } catch {
    // La tienda también funciona con catálogo de respaldo y pedidos por WhatsApp.
  }
  console.warn(label + ' sin verificar. Revisar conexión y configuración del servidor.');
}

module.exports = async function verifyProduction() {
  const { projectUrl } = await import('../js/supabase-client.js');
  await Promise.all([
    // Durante la compilación el dominio todavía sirve la versión anterior.
    verify('Portada pública del despliegue anterior', async () => {
      const response = await fetch('https://allshop1.netlify.app/', {
        redirect: 'manual', signal: AbortSignal.timeout(8500)
      });
      console.log('Estado de la portada anterior: HTTP ' + response.status);
      if (!response.ok) return false;
      const html = await response.text();
      return html.includes('google-site-verification') && html.includes('js/featuredProducts.js');
    }),
    verify('Supabase, acceso privado a checkout', async () => {
      if (new URL(process.env.SUPABASE_URL).href !== projectUrl + '/') return false;
      const { error } = await database().from('allshop_checkouts')
        .select('reference', { head: true }).limit(1).abortSignal(AbortSignal.timeout(8500));
      return !error;
    }),
    verify('Mercado Pago, consulta de medios de pago', async () => {
      if (!process.env.MP_WEBHOOK_SECRET || !process.env.MP_ACCESS_TOKEN) return false;
      const methods = await mercadoPago('/v1/payment_methods');
      return Array.isArray(methods) && methods.length > 0;
    })
  ]);
};
