const hola = document.getElementById('hola');

fetch('/api/auth/yo')
  .then((r) => {
    if (!r.ok) { location.href = 'login.html'; return null; }
    return r.json();
  })
  .then((u) => {
    if (u) hola.textContent = 'Sesión: ' + u.correo + ' (' + u.rol + ')';
  })
  .catch(() => { hola.textContent = 'No se pudo conectar con el servidor.'; });

document.getElementById('salir').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  location.href = 'login.html';
});
