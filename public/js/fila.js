// La fila funciona por consulta: cada 5 segundos se pregunta el turno (y eso avisa que sigues aqui).
const $ = (id) => document.getElementById(id);
const INTERVALO = 5000;
let restantes = null, marca = 0, minutosTurno = 10;

function el(tag, clase, texto) { const e = document.createElement(tag); if (clase) e.className = clase; if (texto !== undefined) e.textContent = texto; return e; }
function fechaLarga(iso) { return new Date(iso).toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' }); }
function mmss(s) { s = Math.max(0, s); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }

function boton(texto, clase, accion) {
  const b = el('button', 'btn ' + clase, texto); b.type = 'button';
  b.addEventListener('click', async () => { b.disabled = true; await accion(); b.disabled = false; });
  return b;
}
function enlace(texto, href) { const a = el('a', 'btn', texto); a.href = href; return a; }

async function tomar() { const r = await api('/api/fila/tomar-turno', { method: 'POST' }); manejar(r); }
async function salir() { const r = await api('/api/fila/cancelar', { method: 'POST' }); manejar(r); }

function pintar(d) {
  const caja = $('caja'); caja.innerHTML = ''; caja.classList.remove('tarjeta-turno'); restantes = null;
  minutosTurno = d.minutosTurno || minutosTurno;
  const t = d.turno;
  if (d.inscrito) {
    caja.append(el('h3', '', 'Ya estás preinscrito'), el('p', '', 'Tu preinscripción del periodo ' + d.periodo.nombre + ' ya está registrada.'));
    const f = el('div', 'centrar-botones'); f.appendChild(enlace('Ver mi preinscripción', 'inicio.html')); caja.appendChild(f);
    return;
  }
  if (!d.periodo) { caja.append(el('h3', '', 'Sin periodo abierto'), el('p', '', 'Por ahora no hay un periodo de preinscripción. Vuelve más tarde.')); return; }
  if (d.periodo.estado === 'proximamente') {
    caja.append(el('h3', '', 'La preinscripción todavía no abre'), el('p', '', 'Periodo ' + d.periodo.nombre + '. Abre el ' + fechaLarga(d.periodo.fechaApertura) + '.'));
    return;
  }
  if (t && t.estado === 'espera') {
    caja.append(el('div', 'turno-etiqueta', 'Tu turno'), el('div', 'turno-numero', '#' + t.numero));
    const datos = el('div', 'datos-fila');
    const a = el('div'); a.append(el('b', '', String(t.posicion)), document.createTextNode('lugar en la fila'));
    const b = el('div'); b.append(el('b', '', '≈ ' + t.esperaMinutos + ' min'), document.createTextNode('espera estimada'));
    datos.append(a, b); caja.appendChild(datos);
    const f = el('div', 'centrar-botones'); f.appendChild(boton('Salir de la fila', 'btn-sec', salir)); caja.appendChild(f);
    caja.appendChild(el('p', 'nota-pie', 'Mantén esta página abierta. Si la cierras más de 30 segundos te marcamos como desconectado y se te salta.'));
    return;
  }
  if (t && t.estado === 'atendiendo') {
    caja.classList.add('tarjeta-turno');
    caja.append(el('div', 'turno-etiqueta', 'Turno #' + t.numero), el('h3', '', '¡Es tu turno!'));
    const c = el('div', 'cuenta'); c.id = 'cuenta'; caja.appendChild(c);
    restantes = t.segundosRestantes; marca = Date.now(); contar();
    caja.appendChild(el('p', '', 'Tienes ' + minutosTurno + ' minutos para completar tu preinscripción.'));
    const f = el('div', 'centrar-botones');
    f.append(enlace('Ir a preinscripción', 'inscripcion.html'), boton('Salir', 'btn-sec', salir));
    caja.appendChild(f);
    return;
  }
  const aviso = t && t.estado === 'expirado' ? 'Se acabó el tiempo de tu turno. Puedes formarte otra vez.'
    : t && t.estado === 'cancelado' ? 'Saliste de la fila. Puedes volver a tomar turno cuando quieras.' : null;
  caja.append(el('h3', '', 'La preinscripción está abierta'), el('p', '', 'Periodo ' + d.periodo.nombre + ' · cierra el ' + fechaLarga(d.periodo.fechaCierre) + '.'));
  if (aviso) caja.appendChild(el('p', 'mensaje mal', aviso));
  const f = el('div', 'centrar-botones'); f.appendChild(boton('Tomar turno', '', tomar)); caja.appendChild(f);
}

function contar() {
  const c = $('cuenta'); if (!c || restantes === null) return;
  const s = restantes - Math.floor((Date.now() - marca) / 1000);
  c.textContent = mmss(s); c.classList.toggle('poco', s <= 60);
}

function manejar(r) {
  if (r.status === 401) { location.href = '/login.html'; return; }
  const err = $('error');
  if (!r.ok) { err.textContent = (r.datos && r.datos.error) || 'No se pudo completar la acción.'; err.hidden = false; return; }
  err.hidden = true; pintar(r.datos);
}

async function consultar() { manejar(await api('/api/fila/mi-turno')); }

(async () => {
  const u = await iniciarPagina(['alumno', 'externo']);
  if (!u) return;
  await consultar();
  setInterval(consultar, INTERVALO);
  setInterval(contar, 1000);
})();
