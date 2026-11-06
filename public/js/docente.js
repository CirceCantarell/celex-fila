const $ = (id) => document.getElementById(id);
let grupoActual = null, minimo = 80;

function td(contenido) {
  const c = document.createElement('td');
  if (typeof contenido === 'string') c.textContent = contenido; else c.appendChild(contenido);
  return c;
}
function mensaje(texto, ok) { const m = $('msg'); m.textContent = texto; m.className = 'mensaje ' + (ok ? 'ok' : 'mal'); m.hidden = false; }
function textoResultado(nota) {
  if (nota === '' || Number.isNaN(Number(nota))) return '';
  return Number(nota) >= minimo ? 'Aprobado' : 'Reprobado';
}

async function cargarGrupos() {
  const r = await api('/api/docente/grupos');
  const lista = r.ok ? r.datos.grupos : [];
  const caja = $('grupos'); caja.innerHTML = '';
  $('vacio').hidden = lista.length > 0;
  for (const g of lista) {
    const t = document.createElement('article'); t.className = 'tarjeta'; t.tabIndex = 0;
    const h = document.createElement('h3'); h.textContent = g.curso + ' ' + g.nivelNombre + ' · ' + g.nombreGrupo;
    const p1 = document.createElement('p'); p1.textContent = (g.modalidad === 'intensivo' ? 'Intensivo' : 'Sabatino') + ' · ' + g.horaInicio + ' a ' + g.horaFin;
    const p2 = document.createElement('p'); p2.textContent = 'Inicia el ' + g.fechaInicio + ' · ' + g.cupoOcupado + ' inscritos';
    t.append(h, p1, p2);
    const abrir = () => abrirGrupo(g);
    t.addEventListener('click', abrir);
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter') abrir(); });
    caja.appendChild(t);
  }
}

async function abrirGrupo(g) {
  const r = await api('/api/docente/grupos/' + g.id + '/alumnos');
  if (!r.ok) { alert((r.datos && r.datos.error) || 'No se pudo abrir el grupo.'); return; }
  grupoActual = g; minimo = r.datos.minimo;
  $('titulo-grupo').textContent = g.curso + ' ' + g.nivelNombre + ' · ' + g.nombreGrupo;
  $('sub-grupo').textContent = 'Se aprueba con ' + minimo + ' o más.';
  $('msg').hidden = true; mostrarErrores($('errores'), []);
  const cuerpo = $('alumnos'); cuerpo.innerHTML = '';
  $('sin-alumnos').hidden = r.datos.alumnos.length > 0;
  $('guardar').hidden = r.datos.alumnos.length === 0;
  for (const a of r.datos.alumnos) {
    const tr = document.createElement('tr');
    const entrada = document.createElement('input');
    entrada.className = 'nota'; entrada.type = 'number'; entrada.min = '0'; entrada.max = '100'; entrada.step = '0.1';
    entrada.dataset.usuario = a.usuarioId;
    entrada.dataset.original = a.calificacion === null ? '' : String(a.calificacion);
    entrada.value = entrada.dataset.original;
    entrada.setAttribute('aria-label', 'Calificación de ' + a.nombre);
    const res = td(textoResultado(entrada.value));
    entrada.addEventListener('input', () => { res.textContent = textoResultado(entrada.value); });
    tr.append(td(a.nombre), td(a.boleta || '—'), td(a.conBeca ? 'Sí' : 'No'), td(entrada), res);
    cuerpo.appendChild(tr);
  }
  $('vista-lista').hidden = true; $('vista-grupo').hidden = false;
}

$('volver').addEventListener('click', () => { $('vista-grupo').hidden = true; $('vista-lista').hidden = false; cargarGrupos(); });

$('guardar').addEventListener('click', async () => {
  const items = []; const faltas = [];
  document.querySelectorAll('#alumnos input.nota').forEach((i) => {
    if (i.value === '' || i.value === i.dataset.original) return;     // solo lo que cambio
    const n = Number(i.value);
    if (Number.isNaN(n) || n < 0 || n > 100) faltas.push('Las calificaciones van de 0 a 100.');
    else items.push({ usuarioId: Number(i.dataset.usuario), calificacion: n });
  });
  mostrarErrores($('errores'), [...new Set(faltas)]);
  if (faltas.length) return;
  if (!items.length) { mensaje('No hay cambios que guardar.', false); return; }
  $('guardar').disabled = true;
  const r = await api('/api/docente/grupos/' + grupoActual.id + '/calificaciones', { method: 'PUT', body: { calificaciones: items } });
  $('guardar').disabled = false;
  if (!r.ok) { const d = r.datos || {}; mostrarErrores($('errores'), d.errores || [d.error || 'No se pudo guardar.']); return; }
  mensaje('Calificaciones guardadas (' + r.datos.guardadas + ').', true);
  document.querySelectorAll('#alumnos input.nota').forEach((i) => { i.dataset.original = i.value; });
});

(async () => {
  const u = await iniciarPagina(['docente']);
  if (!u) return;
  cargarGrupos();
})();
