document.querySelectorAll('[data-toggle]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const inp = document.getElementById(btn.dataset.toggle);
    const visible = inp.type === 'text';
    inp.type = visible ? 'password' : 'text';
    btn.textContent = visible ? 'Ver' : 'Ocultar';
  });
});

document.getElementById('form-solicitud').addEventListener('submit', (e) => {
  e.preventDefault();
  const correo = document.getElementById('correo-rec').value.trim();
  if (!/^\S+@\S+\.\S+$/.test(correo)) {
    document.getElementById('errores-rec').innerHTML = '<li>Escribe un correo válido.</li>';
    return;
  }
  document.getElementById('errores-rec').innerHTML = '';
  document.getElementById('aviso-neutro').hidden = false;
  document.getElementById('form-restablecer').hidden = false;
});

document.getElementById('form-restablecer').addEventListener('submit', (e) => {
  e.preventDefault();
  const err = document.getElementById('errores-rec');
  const codigo = document.getElementById('codigo').value.trim();
  const p1 = document.getElementById('nueva-pass').value;
  const p2 = document.getElementById('confirma-pass').value;
  const lista = [];
  if (!codigo) lista.push('Ingresa el código de verificación.');
  if (p1.length < 8) lista.push('La contraseña necesita al menos 8 caracteres.');
  if (p1 !== p2) lista.push('Las contraseñas no coinciden.');
  err.innerHTML = lista.map((m) => '<li>' + m + '</li>').join('');
});
