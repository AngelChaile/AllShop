(function() {
  let productos = [];
  let categorias = [];
  let imagenesParaSubir = [null, null, null, null];
  let imagenesExistentes = [];

  // ========== FUNCIONES ==========
  async function cargarDatos() {
    try {

      const [{ isProductPhoto }, productosRes, categoriasRes] = await Promise.all([
        import('../js/supabase-client.js'),
        adminFetch('/.netlify/functions/admin-productos'),
        adminFetch('/.netlify/functions/admin-categorias')
      ]);

      if (!productosRes.ok || !categoriasRes.ok) {
        throw new Error('Error al cargar datos');
      }

      productos = (await productosRes.json()).map(item => ({
        ...item, imagenes: (item.imagenes || []).filter(isProductPhoto)
      }));
      categorias = await categoriasRes.json();

      const categoriaFilter = document.getElementById('categoriaFilter');
      const categoriaSelect = document.getElementById('categoria_id');

      categoriaFilter.innerHTML = '<option value="">Todas las categorías</option>';
      categoriaSelect.innerHTML = '<option value="">Sin categoría</option>';

      categorias.forEach(cat => {
        categoriaFilter.add(new Option(cat.nombre, cat.id));
        categoriaSelect.add(new Option(cat.nombre, cat.id));
      });

      renderizarProductos();
    } catch (error) {
      console.error('Error:', error);
      document.getElementById('productosContainer').innerHTML =
        '<p style="text-align: center; color: #dc3545;">Error al cargar productos</p>';
    }
  }

  function renderizarProductos() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const categoriaId = document.getElementById('categoriaFilter').value;
    const stockFilter = document.getElementById('stockFilter').value;

    let filtrados = productos.filter(p => {
      const matchesSearch = p.nombre.toLowerCase().includes(searchTerm) ||
                           (p.detalle && p.detalle.toLowerCase().includes(searchTerm));
      const matchesCategoria = !categoriaId || p.categoria_id == categoriaId;
      const matchesStock = !stockFilter ||
                          (stockFilter === 'bajo' && p.stock < 5 && p.stock > 0) ||
                          (stockFilter === 'cero' && p.stock === 0);
      return matchesSearch && matchesCategoria && matchesStock;
    });

    const container = document.getElementById('productosContainer');

    if (filtrados.length === 0) {
      container.innerHTML = '<p style="text-align: center; color: #666;">No hay productos</p>';
      return;
    }

    container.innerHTML = filtrados.map(p => `
      <div class="producto-card">
        <img src="${escapeText(p.imagenes?.[0] || '../img/placeholder.svg')}" class="producto-img" alt="${escapeText(p.nombre)}">
        <div class="producto-info">
          <h3>${escapeText(p.nombre)}</h3>
          <p>${escapeText(p.detalle)}</p>
          <div class="producto-precios">
            <span class="precio-original">$${p.precio}</span>
            <span class="precio-oferta">$${p.precio_oferta}</span>
          </div>
          <span class="producto-stock ${p.stock === 0 ? 'stock-cero' : (p.stock < 5 ? 'stock-bajo' : 'stock-alto')}">
            Stock: ${p.stock}
          </span>
          <div class="producto-acciones">
            <button class="btn-editar" data-edit="${Number(p.id)}">Editar</button>
            <button class="btn-eliminar" data-delete="${Number(p.id)}">Eliminar</button>
          </div>
        </div>
      </div>
    `).join('');
  }

  // Preview de imágenes
  document.querySelectorAll('.imagen-input').forEach((input, index) => {
    input.addEventListener('change', function(e) {
      const previewDiv = document.getElementById(`preview${index + 1}`);
      if (this.files && this.files[0]) {
        const reader = new FileReader();
        reader.onload = (e) => {
          previewDiv.innerHTML = `<img src="${e.target.result}" class="preview-img" alt="Preview">`;
        };
        reader.readAsDataURL(this.files[0]);
        imagenesParaSubir[index] = this.files[0];
      } else {
        previewDiv.innerHTML = '';
        imagenesParaSubir[index] = null;
      }
    });
  });

  window.mostrarModal = function(producto = null) {
    document.getElementById('modalTitle').textContent = producto ? 'Editar Producto' : 'Nuevo Producto';
    document.getElementById('productoId').value = producto?.id || '';
    document.getElementById('nombre').value = producto?.nombre || '';
    document.getElementById('detalle').value = producto?.detalle || '';
    document.getElementById('descripcion').value = producto?.descripcion || '';
    document.getElementById('precio').value = producto?.precio || '';
    document.getElementById('precioOferta').value = producto?.precio_oferta || '';
    document.getElementById('stock').value = producto?.stock || 0;
    document.getElementById('categoria_id').value = producto?.categoria_id || '';
    document.getElementById('destacado').checked = producto?.destacado || false;

    imagenesExistentes = producto?.imagenes || [];
    for (let i = 0; i < 4; i++) {
      const previewDiv = document.getElementById(`preview${i + 1}`);
      if (imagenesExistentes[i]) {
        previewDiv.innerHTML = `<img src="${escapeText(imagenesExistentes[i])}" class="preview-img" alt="Preview">`;
      } else {
        previewDiv.innerHTML = '';
      }
    }

    imagenesParaSubir = [null, null, null, null];
    document.getElementById('productoModal').style.display = 'flex';
  };

  window.cerrarModal = function() {
    document.getElementById('productoModal').style.display = 'none';
    document.getElementById('productoForm').reset();
    for (let i = 0; i < 4; i++) {
      document.getElementById(`preview${i + 1}`).innerHTML = '';
    }
    imagenesParaSubir = [null, null, null, null];
    imagenesExistentes = [];
  };

  window.editarProducto = function(id) {
    const producto = productos.find(p => p.id === id);
    mostrarModal(producto);
  };

  window.eliminarProducto = async function(id) {
    const result = await Swal.fire({
      title: '¿Eliminar producto?',
      text: 'Esta acción no se puede deshacer',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Sí, eliminar'
    });

    if (result.isConfirmed) {
      try {
        const response = await adminFetch(`/.netlify/functions/admin-productos?id=${id}`, {
          method: 'DELETE'
        });

        if (!response.ok) throw new Error();

        Swal.fire('Eliminado', 'Producto eliminado correctamente', 'success');
        cargarDatos();
      } catch {
        Swal.fire('Error', 'No se pudo eliminar el producto', 'error');
      }
    }
  };

  async function subirMultiplesImagenes() {
    const urls = [...imagenesExistentes];
    if (!imagenesParaSubir.some(Boolean)) return urls;
    const { projectUrl, publicKey } = await import('../js/supabase-client.js');
    const supabase = window.supabase.createClient(projectUrl, publicKey);
    for (let i = 0; i < imagenesParaSubir.length; i++) {
      const file = imagenesParaSubir[i];
      if (file) {
        if (file.size > 5 * 1024 * 1024) throw new Error('La imagen supera 5 MB.');
        const response = await adminFetch('/.netlify/functions/admin-upload', {
          method: 'POST', body: JSON.stringify({ type: file.type })
        });
        if (!response.ok) throw new Error('No se pudo preparar la subida de imagen.');
        const { path, token, publicUrl } = await response.json();
        const { error } = await supabase.storage.from('productos').uploadToSignedUrl(path, token, file);
        if (error) throw new Error('No se pudo guardar la imagen.');
        urls[i] = publicUrl;
      }
    }
    return urls;
  }

  document.getElementById('productoForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    Swal.fire({
      title: 'Guardando...',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading()
    });

    try {
      const todasLasImagenes = (await subirMultiplesImagenes()).filter(Boolean);

      const productoData = {
        id: document.getElementById('productoId').value || undefined,
        nombre: document.getElementById('nombre').value,
        detalle: document.getElementById('detalle').value,
        descripcion: document.getElementById('descripcion').value,
        precio: parseFloat(document.getElementById('precio').value),
        precio_oferta: parseFloat(document.getElementById('precioOferta').value),
        stock: parseInt(document.getElementById('stock').value),
        categoria_id: document.getElementById('categoria_id').value || null,
        destacado: document.getElementById('destacado').checked,
        imagenes: todasLasImagenes.length > 0 ? todasLasImagenes : undefined
      };

      const response = await adminFetch('/.netlify/functions/admin-productos', {
        method: productoData.id ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(productoData)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al guardar');
      }

      Swal.fire({
        icon: 'success',
        title: 'Éxito',
        text: `Producto ${productoData.id ? 'actualizado' : 'creado'} correctamente`,
        timer: 1500,
        showConfirmButton: false
      });

      cerrarModal();
      cargarDatos();

    } catch (error) {
      console.error('Error:', error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: error.message || 'No se pudo guardar el producto'
      });
    }
  });

  // Event Listeners
  document.getElementById('btnNuevoProducto').addEventListener('click', () => mostrarModal());
  document.getElementById('btnCancelar').addEventListener('click', cerrarModal);
  document.getElementById('productosContainer').onclick = event => {
    const { edit, delete: remove } = event.target.dataset;
    if (edit) editarProducto(Number(edit));
    if (remove) eliminarProducto(Number(remove));
  };

  document.getElementById('searchInput').addEventListener('input', renderizarProductos);
  document.getElementById('categoriaFilter').addEventListener('change', renderizarProductos);
  document.getElementById('stockFilter').addEventListener('change', renderizarProductos);

  cargarDatos();
})();
