async function cargarPedidos() {
  try {
    const res = await adminFetch('/.netlify/functions/admin-pedidos');
    const pedidos = await res.json();

    const container = document.getElementById('pedidosContainer');
    container.innerHTML = pedidos.length ? pedidos.map(p => `
      <div class="pedido-card">
        <div class="pedido-header">
          <strong>Pedido #${p.id}</strong>
          <span class="estado ${escapeText(p.estado)}">${escapeText(p.estado)}</span>
        </div>
        <p><strong>Cliente:</strong> ${escapeText(p.cliente_email)}</p>
        <p><strong>Total:</strong> $${p.total}</p>
        <p><strong>Fecha:</strong> ${new Date(p.created_at).toLocaleString()}</p>
        ${p.datos_entrega?.revisar_stock ? '<p class="revision">Revisar stock antes de entregar</p>' : ''}
        ${p.datos_entrega ? `
          <details>
            <summary>Ver detalles de envío</summary>
            <pre>${escapeText(JSON.stringify(p.datos_entrega, null, 2))}</pre>
          </details>
        ` : ''}
      </div>
    `).join('') : '<p>Todavía no hay pedidos.</p>';
  } catch (error) {
    Swal.fire('Error', 'No se pudieron cargar los pedidos', 'error');
  }
}

cargarPedidos();
