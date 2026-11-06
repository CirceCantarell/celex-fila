const $ = (id) => document.getElementById(id);
let docentes = [];
let cursos = [];

function opcion(valor, texto, sel) {
  const o = document.createElement('option');
  o.value = valor; o.textContent = texto; if (sel) o.selected = true;
  return o;
}

function celda(texto) { const td = document.createElement('td'); td.textContent = texto; return td; }

function selectorDocente(grupo) {
  const s = document.createElement('select'); s.className = 'celda';
  s.setAttribute('aria-label', 'Docente de ' + grupo.curso + ' ' + grupo.nivelNombre + ' ' + grupo.nombreGrupo);
  for (const d of docentes) s.appendChild(opcion(d.id, d.nombre, d.id === grupo.docenteId));
  s.addEventListener('change', async () => {
    const r = await api('/api/admin/grupos/' + grupo.id + '/docente', { method: 'PATCH', body: { docenteId: Number(s.value) } });
    mensaje(r.ok ? 'Docente actualizado.' : ((r.datos && r.datos.error) || 'No se pudo actualizar.'), r.ok);
    if (!r.ok) cargarGrupos();
  });
  return s;
}

function mensaje(texto, ok) {
  const m = $('msg'); m.textContent = texto; m.className = 'mensaje ' + (ok ? 'ok' : 'mal'); m.hidden = false;
}

async function cargarGrupos() {
  const r = await api('/api/admin/grupos');
  const lista = r.ok ? r.datos.grupos : [];
  const cuerpo = $('grupos'); cuerpo.innerHTML = '';
  $('vacio').hidden = lista.length > 0;
  for (const g of lista) {
    const tr = document.createElement('tr');
    tr.append(
      celda(g.curso + ' ' + g.nivelNombre + ' · ' + g.nombreGrupo),
      celda(g.modalidad === 'intensivo' ? 'Intensivo' : 'Sabatino'),
      celda(g.horaInicio + ' a ' + g.horaFin),
      celda(g.fechaInicio),
      celda(g.cupoOcupado + ' / ' + g.cupoTotal),
      celda(g.becasOcupadas + ' / ' + g.cupoBecas)
    );
    const td = document.createElement('td'); td.appendChild(selectorDocente(g)); tr.appendChild(td);
    cuerpo.appendChild(tr);
  }
}

function llenarHoras() {
  for (let h = 7; h <= 18; h++) {
    const a = String(h).padStart(2, '0'), b = String(h + 2).padStart(2, '0');
    $('hora').appendChild(opcion(a + ':00', a + ':00 a ' + b + ':00'));
  }
}

function llenarNiveles() {
  const c = cursos.find((x) => x.nombre === $('curso').value);
  $('nivel').innerHTML = '';
  for (const n of (c ? c.niveles : [])) $('nivel').appendChild(opcion(n.numero, n.nombre));
}
$('curso').addEventListener('change', llenarNiveles);

$('modalidad').addEventListener('change', () => { $('bloque-hora').hidden = $('modalidad').value === 'sabatino'; });

$('form-grupo').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('msg').hidden = true;
  const cuerpo = {
    curso: $('curso').value, nivel: $('nivel').value, nombreGrupo: $('letra').value,
    modalidad: $('modalidad').value, horaInicio: $('hora').value, fechaInicio: $('fecha').value,
    cupoTotal: $('cupo').value, docenteId: $('docente').value
  };
  if (!docentes.length) { mostrarErrores($('errores'), ['Todavía no hay docentes registrados.']); return; }
  mostrarErrores($('errores'), []);
  $('crear').disabled = true;
  const r = await api('/api/admin/grupos', { method: 'POST', body: cuerpo });
  $('crear').disabled = false;
  if (!r.ok) { const d = r.datos || {}; mostrarErrores($('errores'), d.errores || [d.error || 'No se pudo crear el grupo.']); return; }
  mensaje('Grupo creado.', true);
  $('letra').value = '';
  cargarGrupos();
});

const ESTADOS = { proximamente: 'Próximamente', abierto: 'Abierto', cerrado: 'Cerrado' };
const fechaHora = (iso) => new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

async function cargarPeriodos() {
  const r = await api('/api/admin/periodos');
  const cuerpo = $('periodos'); cuerpo.innerHTML = '';
  for (const p of (r.ok ? r.datos.periodos : [])) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    if (p.estado === 'abierto') {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-sec btn-mini'; b.textContent = 'Cerrar ahora';
      b.addEventListener('click', async () => {
        if (!confirm('¿Cerrar la preinscripción de ' + p.nombre + ' ahora? Empieza el plazo para subir documentos.')) return;
        const r = await api('/api/admin/periodos/' + p.id + '/cerrar', { method: 'PATCH' });
        const m = $('msg-periodo'); m.textContent = r.ok ? 'Preinscripción cerrada. Ya puedes revisar documentos en "Revisión de documentos".' : ((r.datos && r.datos.error) || 'No se pudo cerrar.'); m.className = 'mensaje ' + (r.ok ? 'ok' : 'mal'); m.hidden = false;
        cargarPeriodos();
      });
      td.appendChild(b);
    }
    tr.append(celda(p.nombre), celda(fechaHora(p.fechaApertura)), celda(fechaHora(p.fechaCierre)), celda(ESTADOS[p.estado] || p.estado), td);
    cuerpo.appendChild(tr);
  }
}

$('form-periodo').addEventListener('submit', async (e) => {
  e.preventDefault();
  const m = $('msg-periodo'); m.hidden = true;
  const abre = $('p-abre').value, cierra = $('p-cierra').value;
  if (!abre || !cierra) { mostrarErrores($('errores-periodo'), ['Elige cuándo abre y cuándo cierra.']); return; }
  mostrarErrores($('errores-periodo'), []);
  $('crear-periodo').disabled = true;
  // datetime-local no lleva zona horaria: el navegador lo interpreta con la hora de la persona
  const r = await api('/api/admin/periodos', { method: 'POST', body: {
    nombre: $('p-nombre').value, fechaApertura: new Date(abre).toISOString(), fechaCierre: new Date(cierra).toISOString() } });
  $('crear-periodo').disabled = false;
  if (!r.ok) { const d = r.datos || {}; mostrarErrores($('errores-periodo'), d.errores || [d.error || 'No se pudo crear el periodo.']); return; }
  m.textContent = 'Periodo creado.'; m.className = 'mensaje ok'; m.hidden = false;
  $('p-nombre').value = ''; cargarPeriodos();
});

(async () => {
  const u = await iniciarPagina(['administrador']);
  if (!u) return;
  llenarHoras();
  const cr = await api('/api/catalogos/cursos');
  cursos = cr.ok ? cr.datos.cursos : [];
  for (const c of cursos) $('curso').appendChild(opcion(c.nombre, c.nombre));
  llenarNiveles();
  const r = await api('/api/admin/docentes');
  docentes = r.ok ? r.datos.docentes : [];
  for (const d of docentes) $('docente').appendChild(opcion(d.id, d.nombre + ' (' + d.numeroEmpleado + ')'));
  if (!docentes.length) $('docente').appendChild(opcion('', 'Sin docentes registrados'));
  cargarGrupos();
  cargarPeriodos();
})();
