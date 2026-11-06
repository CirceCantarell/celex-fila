// Pequeña ayuda para llamar a la API (la sesion viaja en una cookie httpOnly).
async function api(url, opciones = {}) {
  const config = { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opciones };
  if (opciones.body !== undefined) config.body = JSON.stringify(opciones.body);
  const r = await fetch(url, config);
  let datos = null;
  try { datos = await r.json(); } catch (e) { /* respuesta sin cuerpo */ }
  return { ok: r.ok, status: r.status, datos };
}

function mostrarErrores(lista, mensajes) {
  lista.innerHTML = '';
  for (const m of mensajes) {
    const li = document.createElement('li');
    li.textContent = m;
    lista.appendChild(li);
  }
}
