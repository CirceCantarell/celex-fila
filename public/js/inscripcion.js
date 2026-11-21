const $ = (id) => document.getElementById(id);
let oferta = null, usuario = null, restantes = 0, marca = Date.now();
const elegidos = new Set();
const MESES = { intensivo: 1, sabatino: 2 };

function el(tag, clase, texto) { const e = document.createElement(tag); if (clase) e.className = clase; if (texto !== undefined) e.textContent = texto; return e; }
function td(txt) { const c = document.createElement('td'); if (typeof txt === 'string') c.textContent = txt; else c.appendChild(txt); return c; }
function mostrar(cual) { for (const id of ['sin-turno', 'paso-elegir', 'paso-revisar', 'paso-listo']) $(id).hidden = id !== cual; }
const nombre = (g) => g.curso + ' ' + g.nivelNombre + ' · ' + g.nombreGrupo;
const dias = (g) => (g.modalidad === 'intensivo' ? 'Lunes a viernes' : 'Sábados');

// Misma regla que el servidor (el servidor es quien decide; esto solo avisa antes)
function fin(g) { const f = new Date(g.fechaInicio + 'T00:00:00Z'); f.setUTCMonth(f.getUTCMonth() + MESES[g.modalidad]); return f; }
function traslapan(a, b) {
  if (a.modalidad !== b.modalidad) return false;
  return new Date(a.fechaInicio + 'T00:00:00Z') < fin(b) && new Date(b.fechaInicio + 'T00:00:00Z') < fin(a) &&
         a.horaInicio < b.horaFin && b.horaInicio < a.horaFin;
}
function motivoBloqueo(g) {
  if (elegidos.has(g.id)) return null;
  for (const otroId of elegidos) {
    const o = oferta.grupos.find((x) => x.id === otroId);
    if (o.curso === g.curso) return 'Ya elegiste un grupo de ' + g.curso;
    if (traslapan(o, g)) return 'Se traslapa con ' + nombre(o);
  }
  return null;
}

function horario(g) { const h = Number(g.horaInicio.slice(0, 2)); return h < 12 ? 'manana' : h < 18 ? 'tarde' : 'noche'; }
function pasaFiltros(g) {
  return (!$('f-idioma').value || g.curso === $('f-idioma').value) && (!$('f-nivel').value || g.nivelNombre === $('f-nivel').value) &&
    (!$('f-modalidad').value || g.modalidad === $('f-modalidad').value) && (!$('f-horario').value || horario(g) === $('f-horario').value);
}
// Llena las listas de los filtros con lo que existe en la oferta (conserva lo elegido)
function llenarFiltros() {
  for (const [id, campo] of [['f-idioma', 'curso'], ['f-nivel', 'nivelNombre']]) {
    const s = $(id), actual = s.value, vals = [...new Set(oferta.grupos.map((g) => g[campo]))];
    if (vals.join('|') === [...s.options].slice(1).map((o) => o.value).join('|')) continue;   // sin cambios: no tocar el menu
    s.innerHTML = ''; s.appendChild(new Option('Todos', ''));
    for (const v of vals) s.appendChild(new Option(v, v));
    s.value = vals.includes(actual) ? actual : '';
  }
}

function pintarOferta() {
  const caja = $('oferta'); caja.innerHTML = '';
  const porIdioma = new Map();
  const visibles = oferta.grupos.filter(pasaFiltros);
  for (const g of visibles) { if (!porIdioma.has(g.curso)) porIdioma.set(g.curso, []); porIdioma.get(g.curso).push(g); }
  if (!oferta.grupos.length) caja.appendChild(el('p', 'vacio', 'Por ahora no hay grupos publicados.'));
  else if (!visibles.length) caja.appendChild(el('p', 'vacio', 'Ningún grupo coincide con los filtros elegidos.'));
  for (const [idioma, lista] of porIdioma) {
    const t = el('article', 'tarjeta ancho idioma tabla-caja'); t.appendChild(el('h3', '', idioma));
    const tabla = el('table', 'tabla'); const cuerpo = el('tbody');
    for (const g of lista) {
      const tr = document.createElement('tr');
      const caso = el('input'); caso.type = 'checkbox'; caso.checked = elegidos.has(g.id);
      caso.setAttribute('aria-label', 'Elegir ' + nombre(g));
      const motivo = g.requisito || motivoBloqueo(g); caso.disabled = !!motivo;
      caso.addEventListener('change', () => { if (caso.checked) elegidos.add(g.id); else elegidos.delete(g.id); pintarOferta(); });
      const info = el('span'); info.textContent = nombre(g);
      if (motivo) { info.appendChild(el('br')); info.appendChild(el('span', 'nota-grupo', motivo)); tr.classList.add('choca'); }
      tr.append(td(caso), td(info), td(dias(g) + ' · ' + g.horaInicio + ' a ' + g.horaFin), td('Inicia ' + g.fechaInicio),
        td(g.lugaresLibres > 0 ? 'Disponible · ' + g.cupoOcupado + ' de ' + g.cupoTotal + ' ocupados (' + g.lugaresLibres + (g.lugaresLibres === 1 ? ' libre)' : ' libres)') : 'Sin cupo · ' + g.cupoOcupado + ' de ' + g.cupoTotal));
      cuerpo.appendChild(tr);
    }
    tabla.appendChild(cuerpo); t.appendChild(tabla); caja.appendChild(t);
  }
}

function contar() {
  const s = restantes - Math.floor((Date.now() - marca) / 1000);
  const c = $('tiempo');
  c.textContent = String(Math.floor(Math.max(0, s) / 60)).padStart(2, '0') + ':' + String(Math.max(0, s) % 60).padStart(2, '0');
  c.classList.toggle('poco', s <= 60);
  if (s <= 0 && $('paso-listo').hidden) { oferta = null; sinTurno('Se acabó el tiempo de tu turno', 'Puedes volver a la fila virtual para formarte otra vez.'); }
}

function sinTurno(titulo, texto) {
  $('sin-turno-titulo').textContent = titulo; $('sin-turno-texto').textContent = texto; mostrar('sin-turno');
}

$('revisar').addEventListener('click', () => {
  mostrarErrores($('errores-elegir'), []);
  if (!elegidos.size) { mostrarErrores($('errores-elegir'), ['Elige al menos un grupo.']); return; }
  const datos = $('datos-persona'); datos.innerHTML = '';
  const filas = [['Nombre', usuario.nombreCompleto], ['Correo', usuario.correo]];
  if (usuario.boleta) filas.push(['Boleta', usuario.boleta]);
  if (usuario.carrera) filas.push(['Carrera', usuario.carrera]);
  for (const [k, v] of filas) { const p = el('p'); p.append(el('b', '', k + ': '), document.createTextNode(v)); datos.appendChild(p); }
  const cuerpo = $('resumen'); cuerpo.innerHTML = '';
  for (const id of elegidos) {
    const g = oferta.grupos.find((x) => x.id === id);
    const tr = document.createElement('tr');
    tr.append(td(nombre(g)), td(g.modalidad === 'intensivo' ? 'Intensivo' : 'Sabatino'), td(dias(g) + ' · ' + g.horaInicio + ' a ' + g.horaFin), td(g.fechaInicio), td(g.docenteNombre));
    cuerpo.appendChild(tr);
  }
  $('etiqueta-beca').hidden = !oferta.puedeSolicitarBeca;
  $('con-beca').checked = false; $('etiqueta-beca').classList.remove('activa');
  mostrarErrores($('errores-revisar'), []);
  mostrar('paso-revisar');
});
$('con-beca').addEventListener('change', () => $('etiqueta-beca').classList.toggle('activa', $('con-beca').checked));
$('volver').addEventListener('click', () => mostrar('paso-elegir'));

$('confirmar').addEventListener('click', async () => {
  $('confirmar').disabled = true;
  const r = await api('/api/inscripcion', { method: 'POST', body: { grupoIds: [...elegidos], conBeca: $('con-beca').checked } });
  $('confirmar').disabled = false;
  if (r.ok) {
    $('folio').textContent = r.datos.folio;
    $('listo-periodo').textContent = 'Periodo ' + r.datos.periodo + (r.datos.conBeca ? ' · con beca' : '');
    const cuerpo = $('listo-grupos'); cuerpo.innerHTML = '';
    for (const g of r.datos.grupos) { const tr = document.createElement('tr'); tr.append(td(nombre(g)), td(dias(g) + ' · ' + g.horaInicio + ' a ' + g.horaFin), td('Inicia ' + g.fechaInicio)); cuerpo.appendChild(tr); }
    oferta = null; mostrar('paso-listo'); return;
  }
  const d = r.datos || {};
  mostrarErrores($('errores-revisar'), d.errores || [d.error || 'No se pudo completar la preinscripción.']);
  if (r.status === 409) cargar(false);       // cambio el cupo: se refresca la oferta
});

async function cargar(primera) {
  const r = await api('/api/inscripcion/oferta', primera ? {} : { reintentos: 0 });
  if (r.status === 401) { location.href = '/login.html'; return; }
  if (!r.ok) {
    const e = (r.datos && r.datos.error) || 'No se pudo cargar la preinscripción.';
    sinTurno(r.status === 403 ? 'Necesitas tu turno' : 'Preinscripción no disponible', e); return;
  }
  oferta = r.datos; restantes = oferta.segundosRestantes; marca = Date.now();
  for (const id of [...elegidos]) if (!oferta.grupos.some((g) => g.id === id)) elegidos.delete(id);   // ya sin lugar
  llenarFiltros(); pintarOferta(); contar();
  if (primera || !elegidos.size) mostrar('paso-elegir');
}

(async () => {
  usuario = await iniciarPagina(['alumno', 'externo']);
  if (!usuario) return;
  await cargar(true);
  for (const id of ['f-idioma', 'f-nivel', 'f-modalidad', 'f-horario']) $(id).addEventListener('change', () => { if (oferta) pintarOferta(); });
  setInterval(() => { if (oferta) contar(); }, 1000);
  // Los cupos se refrescan solos cada 5 segundos mientras se eligen grupos
  setInterval(() => { if (oferta && !$('paso-elegir').hidden) cargar(false); }, 5000);
})();
