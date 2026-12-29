async function cargarCategorias() {
  try {
    const res = await adminFetch('/.netlify/functions/admin-categorias');
    const categorias = await res.json();

    const tbody = document.getElementById('tablaCategorias');
    tbody.innerHTML = categorias.map(c => `
      <tr>
        <td>${Number(c.id)}</td>
        <td>${escapeText(c.nombre)}</td>
        <td>${escapeText(c.slug)}</td>
        <td>${escapeText(c.icono || '-')}</td>
        <td>
          <button class="btn btn-edit" data-edit="${Number(c.id)}">Editar</button>
          <button class="btn btn-delete" data-delete="${Number(c.id)}">Eliminar</button>
        </td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-delete]').forEach(btn => {
      btn.onclick = () => eliminarCategoria(Number(btn.dataset.delete));
    });
    tbody.querySelectorAll('[data-edit]').forEach(btn => {
      btn.onclick = () => {
        const c = categorias.find(item => item.id === Number(btn.dataset.edit));
        editarCategoria(c.id, c.nombre, c.slug, c.icono);
      };
    });
  } catch (error) {
    Swal.fire('Error', 'No se pudieron cargar las categorías', 'error');
  }
}

function mostrarModal() {
  document.getElementById('modalTitle').textContent = 'Nueva Categoría';
  document.getElementById('categoriaId').value = '';
  document.getElementById('nombre').value = '';
  document.getElementById('slug').value = '';
  document.getElementById('icono').value = '';
  document.getElementById('modal').style.display = 'flex';
}

function editarCategoria(id, nombre, slug, icono) {
  document.getElementById('modalTitle').textContent = 'Editar Categoría';
  document.getElementById('categoriaId').value = id;
  document.getElementById('nombre').value = nombre;
  document.getElementById('slug').value = slug;
  document.getElementById('icono').value = icono || '';
  document.getElementById('modal').style.display = 'flex';
}

function cerrarModal() {
  document.getElementById('modal').style.display = 'none';
}

async function guardarCategoria() {
  const data = {
    id: document.getElementById('categoriaId').value || undefined,
    nombre: document.getElementById('nombre').value,
    slug: document.getElementById('slug').value || document.getElementById('nombre').value.toLowerCase().replace(/\s+/g, '-'),
    icono: document.getElementById('icono').value
  };

  try {
    const res = await adminFetch('/.netlify/functions/admin-categorias', {
      method: data.id ? 'PUT' : 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });

    if (res.ok) {
      Swal.fire('Éxito', `Categoría ${data.id ? 'actualizada' : 'creada'}`, 'success');
      cerrarModal();
      cargarCategorias();
    } else {
      throw new Error();
    }
  } catch {
    Swal.fire('Error', 'No se pudo guardar', 'error');
  }
}

async function eliminarCategoria(id) {
  const result = await Swal.fire({
    title: '¿Eliminar?',
    text: 'Esta acción no se puede deshacer',
    icon: 'warning',
    showCancelButton: true
  });

  if (result.isConfirmed) {
    try {
      const res = await adminFetch(`/.netlify/functions/admin-categorias?id=${id}`, {
        method: 'DELETE'
      });

      if (res.ok) {
        Swal.fire('Eliminado', 'Categoría eliminada', 'success');
        cargarCategorias();
      } else {
        const data = await res.json();
        Swal.fire('Error', data.error || 'No se pudo eliminar', 'error');
      }
    } catch {
      Swal.fire('Error', 'No se pudo eliminar', 'error');
    }
  }
}

document.getElementById('nuevaCategoria').onclick = mostrarModal;
document.getElementById('guardarCategoria').onclick = guardarCategoria;
document.getElementById('cancelarCategoria').onclick = cerrarModal;
cargarCategorias();
