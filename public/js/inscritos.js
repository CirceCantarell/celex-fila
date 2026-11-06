const $ = (id) => document.getElementById(id);
let inscritos = [];

function celda(texto) { const td = document.createElement('td'); td.textContent = texto; return td; }

function pintar() {
  const q = $('buscar').value.trim().toLowerCase(), filtro = $('grupo').value;
  // cada persona aparece en todos los grupos en los que esta inscrita
  const porGrupo = new Map();
  for (const i of inscritos) {
    if (q && ![i.nombre, i.correo, i.boleta, i.folio].some((v) => v && String(v).toLowerCase().includes(q))) continue;
    for (const g of (i.gruposDetalle || [])) {
      if (filtro && String(g.id) !== filtro) continue;
      if (!porGrupo.has(g.id)) porGrupo.set(g.id, { etiqueta: g.etiqueta, personas: [] });
      porGrupo.get(g.id).personas.push(i);
    }
  }
  const caja = $('grupos'); caja.innerHTML = '';
  const orden = [...porGrupo.values()].sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'es'));
  for (const g of orden) {
    const art = document.createElement('article'); art.className = 'tarjeta ancho tabla-caja'; art.style.marginBottom = '16px';
    const h = document.createElement('h3'); h.textContent = g.etiqueta + ' · ' + g.personas.length + (g.personas.length === 1 ? ' persona' : ' personas');
    const tabla = document.createElement('table'); tabla.className = 'tabla';
    tabla.innerHTML = '<thead><tr><th>Nombre</th><th>Boleta</th><th>Correo</th><th>Tipo</th><th>Beca</th><th>Folio</th></tr></thead>';
    const cuerpo = document.createElement('tbody');
    for (const i of g.personas.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'))) {
      const tr = document.createElement('tr');
      tr.append(celda(i.nombre || '—'), celda(i.boleta || '—'), celda(i.correo), celda(i.rol === 'externo' ? 'Externo' : 'Alumno IPN'), celda(i.conBeca ? 'Sí' : 'No'), celda(i.folio));
      cuerpo.appendChild(tr);
    }
    tabla.appendChild(cuerpo); art.append(h, tabla); caja.appendChild(art);
  }
  $('resumen').textContent = inscritos.length + (inscritos.length === 1 ? ' persona inscrita' : ' personas inscritas') + ' en total';
  $('vacio').hidden = orden.length > 0;
  $('vacio').textContent = inscritos.length ? 'Nadie coincide con ese filtro.' : 'Todavía no hay personas inscritas. Aparecen aquí cuando se aprueban todos sus documentos.';
}

function llenarGrupos() {
  const sel = $('grupo'), actual = sel.value, vistos = new Map();
  for (const i of inscritos) for (const g of (i.gruposDetalle || [])) vistos.set(String(g.id), g.etiqueta);
  sel.innerHTML = '<option value="">Todos los grupos</option>';
  for (const [id, et] of [...vistos].sort((a, b) => a[1].localeCompare(b[1], 'es'))) {
    const o = document.createElement('option'); o.value = id; o.textContent = et; sel.appendChild(o);
  }
  sel.value = vistos.has(actual) ? actual : '';
}

$('buscar').addEventListener('input', pintar);
$('grupo').addEventListener('change', pintar);

(async () => {
  const u = await iniciarPagina(['administrador']);
  if (!u) return;
  const r = await api('/api/admin/inscripciones');
  inscritos = r.ok ? r.datos.inscripciones.filter((i) => i.inscrita) : [];
  llenarGrupos(); pintar();
})();
