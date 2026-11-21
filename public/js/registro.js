const form = document.getElementById('form-registro');
const errores = document.getElementById('errores');
const boton = document.getElementById('crear');
const $ = (id) => document.getElementById(id);

const perfilElegido = () => form.querySelector('input[name=perfil]:checked').value;

function mostrarCamposDelPerfil() {
  const perfil = perfilElegido();
  form.querySelectorAll('.opcion').forEach((o) => {
    o.classList.toggle('activa', o.querySelector('input').checked);
  });
  form.querySelectorAll('[data-perfil]').forEach((bloque) => {
    bloque.hidden = bloque.dataset.perfil !== perfil;
  });
}
form.querySelectorAll('input[name=perfil]').forEach((r) => r.addEventListener('change', mostrarCamposDelPerfil));
mostrarCamposDelPerfil();

$('ver').addEventListener('click', (e) => {
  const campo = $('password');
  const visible = campo.type === 'text';
  campo.type = visible ? 'password' : 'text';
  e.target.textContent = visible ? 'Ver' : 'Ocultar';
});

api('/api/catalogos/carreras').then((r) => {
  const lista = r.ok ? r.datos.carreras : [];
  for (const c of lista) {
    const op = document.createElement('option');
    op.value = c; op.textContent = c;
    $('carrera').appendChild(op);
  }
});

function validar(datos) {
  const f = [];
  if (!/^\S+@\S+\.\S+$/.test(datos.correo)) f.push('Escribe un correo válido.');
  else if (datos.perfil === 'alumno' && !datos.correo.toLowerCase().endsWith('@alumno.ipn.mx')) f.push('Los alumnos deben registrarse con su correo institucional (@alumno.ipn.mx).');
  if (datos.password.length < 8) f.push('La contraseña necesita al menos 8 caracteres.');
  if (datos.nombreCompleto.split(/\s+/).filter(Boolean).length < 2) f.push('Escribe tu nombre completo empezando por apellidos.');
  if (datos.perfil === 'alumno' && !/^\d{10}$/.test(datos.boleta)) f.push('La boleta debe tener 10 dígitos.');
  if (datos.perfil === 'docente' && !/^[A-Za-z0-9]{4,20}$/.test(datos.numeroEmpleado)) f.push('Escribe tu número de empleado (4 a 20 letras o números).');
  if (datos.perfil === 'externo') {
    if (!/^\d{10}$/.test(datos.telefono)) f.push('El teléfono debe tener 10 dígitos.');
    if (datos.ocupacion.trim().length < 2) f.push('Escribe tu ocupación.');
  }
  return f;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const perfil = perfilElegido();
  const datos = {
    perfil,
    correo: $('correo').value.trim(),
    password: $('password').value,
    nombreCompleto: $('nombre').value.trim()
  };
  if (perfil === 'alumno') { datos.boleta = $('boleta').value.trim(); datos.carrera = $('carrera').value; }
  if (perfil === 'docente') datos.numeroEmpleado = $('empleado').value.trim();
  if (perfil === 'externo') { datos.telefono = $('telefono').value.trim(); datos.ocupacion = $('ocupacion').value.trim(); }

  const faltas = validar(datos);
  mostrarErrores(errores, faltas);
  if (faltas.length) return;

  boton.disabled = true;
  const r = await api('/api/auth/registro', { method: 'POST', body: datos });
  boton.disabled = false;
  if (r.ok) { location.href = 'login.html?registro=ok'; return; }
  const d = r.datos || {};
  mostrarErrores(errores, d.errores || [d.error || 'No se pudo crear la cuenta. Intenta de nuevo.']);
});
