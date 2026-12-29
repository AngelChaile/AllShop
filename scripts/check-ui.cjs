const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');

async function run() {
  const port = '4179';
  const server = spawn(process.execPath, ['scripts/dev.cjs'], { env: { ...process.env, PORT: port }, windowsHide: true });
  let browser;
  try {
    await Promise.race([
      once(server.stdout, 'data'),
      once(server, 'exit').then(() => { throw new Error('No se pudo abrir el puerto ' + port); })
    ]);
    const { products } = await import('../js/products.js');
    browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
    const context = await browser.newContext({ baseURL: 'http://127.0.0.1:' + port });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (/violates .*Content Security Policy/i.test(message.text())) errors.push(message.text());
    });
    const rows = structuredClone(products);
    rows[0].imagenes.push(rows[1].imagenes[0]);
    let offline = false;
    await page.route('https://*.supabase.co/**', route =>
      offline ? route.abort() : route.fulfill({ json: rows }));
    await page.route('https://formsubmit.co/**', route => route.fulfill({ json: { success: 'true' } }));
    let order;
    await page.route('**/.netlify/functions/mercado-pago', route => {
      order = route.request().postDataJSON();
      return route.fulfill({ status: 503, json: {} });
    });
    const goto = async path => {
      await page.goto(path);
      await page.locator('.loading').waitFor({ state: 'detached' });
      await page.evaluate(() => document.fonts.ready);
    };
    async function check(label) {
      const bad = await page.evaluate(() => document.body.scrollWidth > innerWidth);
      if (bad) errors.push('Desborde en ' + label);
      const report = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
      for (const rule of report.violations) {
        errors.push(label + ' / ' + rule.id + ' / ' + rule.nodes[0].target + ' / ' + rule.nodes[0].failureSummary);
      }
    }
    for (const width of [390, 1366]) {
      await page.setViewportSize({ width, height: 880 });
      await page.evaluate(() => { if (location.protocol === 'http:') localStorage.clear(); });
      await goto('/');
      await check('inicio ' + width);
      await page.locator('.switch button').last().click();
      assert.match(await page.locator('.hero .btn').getAttribute('href'), /pasteleria/);
      await page.locator('.hero .btn').click();
      await page.waitForSelector('.product');
      assert.equal(await page.locator('.product').count(), 2);
      await page.click('#reset');
      await page.waitForSelector('.product');
      await check('tienda ' + width);
      await page.click('#pagination button:nth-child(2)');
      await page.fill('#search-input', 'sarten asas');
      assert.equal(await page.locator('.product').count(), 1);
      await page.fill('#search-input', 'producto inexistente');
      await page.waitForSelector('.empty');
      await page.fill('#search-input', 'set matero');
      await page.click('[data-fav="31"]');
      await page.click('#saved');
      await page.waitForSelector('.product');
      assert.equal(await page.locator('.product').count(), 1);
      await page.click('.product a');
      await page.waitForSelector('#add');
      await check('detalle ' + width);
      await page.locator('.thumbnails button').last().click();
      assert.equal(await page.getAttribute('.main-image', 'src'), rows[1].imagenes[0]);
      await page.click('#buy [data-step="1"]');
      await page.click('#add');
      assert.equal(await page.textContent('#count'), '2');
      await page.click('#buy a');
      await page.waitForSelector('#coupon');
      await page.click('.line [data-step="-1"]');
      await page.fill('#coupon input', 'familia');
      await page.click('#coupon button');
      assert.match(await page.textContent('.total'), /22.500/);
      await page.reload();
      await page.waitForSelector('#pay');
      await check('carrito ' + width);
      const link = new URL(await page.getAttribute('.summary a.secondary', 'href'));
      assert.match(link.searchParams.get('text'), /22.500/);
      if (process.env.UI_OUTPUT) await page.screenshot({ path: process.env.UI_OUTPUT + '/cart' + width + '.png' });
      await page.click('#pay');
      await check('formulario de pago ' + width);
      for (const [name, value] of Object.entries({name:'Prueba', email:'test@example.org', phone:'1112345678', address:'Morón'})) {
        await page.fill('[name=' + name + ']', value);
      }
      await page.click('#customer button');
      await page.waitForSelector('#checkout-error:text("No pudimos")');
      assert.equal(order.total, 2250000);
      assert.deepEqual(order.items, [{ id: 31, quantity: 1 }]);
      await page.keyboard.press('Escape');
      await goto('/pago-exitoso.html');
      assert.equal(await page.textContent('#count'), '1');
      await goto('/cart.html');
      await page.click('[data-remove]');
      await page.waitForSelector('.empty');
      await goto('/about.html');
      await check('nosotros ' + width);
      await goto('/contact.html');
      await check('contacto ' + width);
      for (const [name, value] of Object.entries({name:'Prueba', email:'test@example.org', asunto:'Pruebas', message:'Mensaje local'})) {
        await page.fill('[name=' + name + ']', value);
      }
      await page.click('#contact-form button');
      await page.waitForSelector('#contact-form p:text("Recibimos")');
      console.log('Recorrido de compra completado a ' + width + ' px');
    }
    // Una devolución válida requiere confirmación del servidor antes de vaciar el carrito.
    await goto('/shop.html');
    await page.locator('.quick').first().click();
    await page.evaluate(() => localStorage.setItem('pendingOrder', JSON.stringify({
      reference: 'test-reference', items: JSON.parse(localStorage.getItem('cart'))
    })));
    await page.route('**/.netlify/functions/payment-status', route => route.fulfill({ json: { approved: true } }));
    await goto('/pago-exitoso.html?external_reference=test-reference');
    await page.waitForSelector('h1:text("¡Pago aprobado!")');
    assert.equal(await page.textContent('#count'), '0');
    // El administrador se prueba con datos inventados, sin iniciar una sesión real.
    await page.route('**/.netlify/functions/admin-*', route => {
      const endpoint = route.request().url().split('admin-').pop();
      const data = {
        dashboard: { totalProductos: 26, totalCategorias: 5, pedidosPendientes: 1, stockBajo: 4 },
        pedidos: [{ id: 1, estado: 'pagado', cliente_email: 'test@example.org', total: 100, datos_entrega: { revisar_stock: true } }],
        categorias: [{ id: 7, nombre: "Bazar's", slug: 'bazar' }],
        productos: [{ ...rows[0], imagenes: [] }]
      };
      return route.fulfill({ json: data[endpoint] });
    });
    await goto('/admin/index.html');
    await page.waitForSelector('#totalProductos:text("26")');
    await goto('/admin/productos.html');
    assert.ok(await page.evaluate(() => Boolean(window.supabase?.createClient && window.Swal?.fire)));
    await page.click('.btn-editar');
    assert.equal(await page.inputValue('#nombre'), rows[0].nombre);
    await page.click('#btnCancelar');
    await page.click('.btn-eliminar');
    await page.waitForSelector('.swal2-popup');
    await page.click('.swal2-cancel');
    await goto('/admin/categorias.html');
    await page.click('[data-edit]');
    assert.equal(await page.inputValue('#nombre'), "Bazar's");
    await page.click('#cancelarCategoria');
    await page.click('#nuevaCategoria');
    assert.equal(await page.inputValue('#nombre'), '');
    await goto('/admin/pedidos.html');
    await page.waitForSelector('.revision');
    await goto('/admin/login.html');
    await page.waitForSelector('#loginForm');
    offline = true;
    await goto('/shop.html?categoria=ropa');
    await page.waitForSelector('.notice');
    assert.equal(await page.locator('.product').count(), 2);
    await page.locator('.quick').first().click();
    await goto('/cart.html');
    assert.ok(await page.isDisabled('#pay'));
    assert.deepEqual(errors, []);
    console.log('Respaldo, accesibilidad y carrito verificados');
  } finally {
    await browser?.close();
    server.kill();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
