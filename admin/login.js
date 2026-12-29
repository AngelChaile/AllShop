document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  if (!username || !password) {
    Swal.fire('Error', 'Completa todos los campos', 'warning');
    return;
  }

  try {
    const response = await fetch('/.netlify/functions/admin-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await response.json();

    if (response.ok) {

      Swal.fire({
        icon: 'success',
        title: '¡Bienvenido!',
        text: 'Inicio de sesión exitoso',
        timer: 1500,
        showConfirmButton: false
      }).then(() => {
        window.location.href = 'index.html';
      });
    } else {
      Swal.fire('Error', data.error || 'Credenciales incorrectas', 'error');
    }
  } catch (error) {
    console.error('Error:', error);
    Swal.fire('Error', 'Error de conexión con el servidor', 'error');
  }
});
