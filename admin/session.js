try { localStorage.removeItem('adminToken'); } catch { /* Sin almacenamiento local */ }

function escapeText(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

async function adminFetch(url, options) {
  const response = await fetch(url, options);
  if (response.status === 401) {
    location.replace('login.html');
    throw new Error('La sesión venció.');
  }
  return response;
}

async function logout() {
  const res = await fetch('/.netlify/functions/admin-login', { method: 'DELETE' });
  if (res.ok) location.replace('login.html');
  else alert('No se pudo cerrar la sesión. Volvé a intentarlo.');
}

window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('logoutBtn')?.addEventListener('click', event => {
    event.preventDefault();
    logout();
  });
});
