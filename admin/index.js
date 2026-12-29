// Cargar estadísticas
async function cargarEstadisticas() {
  try {
    const response = await adminFetch('/.netlify/functions/admin-dashboard');
    const data = await response.json();

    if (response.ok) {
      document.getElementById('totalProductos').textContent = data.totalProductos;
      document.getElementById('totalCategorias').textContent = data.totalCategorias;
      document.getElementById('pedidosPendientes').textContent = data.pedidosPendientes;
      document.getElementById('stockBajo').textContent = data.stockBajo;
    }
  } catch (error) {
    console.error('Error cargando estadísticas:', error);
  }
}

cargarEstadisticas();
