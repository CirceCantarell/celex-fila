const form = document.getElementById('form-login');
const errores = document.getElementById('errores');
const boton = document.getElementById('entrar');

document.getElementById('ver').addEventListener('click', (e) => {
  const campo = document.getElementById('password');
  const visible = campo.type === 'text';
  campo.type = visible ? 'password' : 'text';
  e.target.textContent = visible ? 'Ver' : 'Ocultar';
});

if (new URLSearchParams(location.search).get('registro') === 'ok') {
  const aviso = document.getElementById('aviso');
  aviso.textContent = 'Cuenta creada. Ya puedes iniciar sesión.';
  aviso.hidden = false;
}

api('/api/catalogos/config').then((r) => {
  if (r.ok && r.datos.demo) document.getElementById('demo').hidden = false;
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const correo = document.getElementById('correo').value.trim();
  const password = document.getElementById('password').value;
  const faltas = [];
  if (!/^\S+@\S+\.\S+$/.test(correo)) faltas.push('Escribe un correo válido.');
  if (!password) faltas.push('Escribe tu contraseña.');
  mostrarErrores(errores, faltas);
  if (faltas.length) return;

  boton.disabled = true;
  const r = await api('/api/auth/login', { method: 'POST', body: { correo, password } });
  boton.disabled = false;
  if (r.ok) { location.href = r.datos.destino; return; }
  const d = r.datos || {};
  mostrarErrores(errores, d.errores || [d.error || 'No se pudo iniciar sesión. Intenta de nuevo.']);
});
