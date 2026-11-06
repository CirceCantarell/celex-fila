const $ = (id) => document.getElementById(id);
const POR_PAGINA = 20;
let todas = [], pestana = 'revisar', visibles = POR_PAGINA;

const ESTADO_DOC = { sin_subir: ['Sin subir', ''], pendiente: ['En revisión', 'pastilla-amarilla'], aprobado: ['Aprobado', 'pastilla-verde'], rechazado: ['Rechazado', 'pastilla-rosa'] };
const VACIO = { revisar: 'No hay documentos por revisar.', incompletos: 'Nadie tiene documentos pendientes de subir.', liberados: 'Todavía no se ha liberado ningún lugar.' };

function aviso(texto, ok) { const m = $('msg'); m.textContent = texto; m.className = 'mensaje ' + (ok ? 'ok' : 'mal'); m.hidden = false; }

// En que pestana va cada preinscripcion (las inscritas no aparecen aqui)
function clasificar(i) {
  if (i.cancelada) return 'liberados';
  if (i.inscrita) return null;
  return i.documentos.some((d) => d.estado === 'pendiente') ? 'revisar' : 'incompletos';
}

async function revisarDoc(id, estado, obs) {
  const r = await api('/api/admin/documentos/' + id + '/revisar', { method: 'POST', body: { estado, observaciones: obs } });
  if (!r.ok) { const d = r.datos || {}; aviso((d.errores && d.errores[0]) || d.error || 'No se pudo guardar la revisión.', false); return; }
  aviso(r.datos.beca_retirada ? 'Documento rechazado. Se retiró la beca de esa persona.' : r.datos.inscrito ? 'Documento aprobado. Con esto la persona quedó inscrita y pasó a "Inscritos".' : 'Revisión guardada.', true);
  cargar();
}

function bloqueDoc(d) {
  const div = document.createElement('div'); div.className = 'doc-linea';
  const [txt, clase] = ESTADO_DOC[d.estado] || [d.estado, ''];
  const nombre = document.createElement('b'); nombre.textContent = d.etiqueta + ' ';
  const pil = document.createElement('span'); pil.className = 'pastilla ' + clase; pil.textContent = txt;
  div.append(nombre, pil);
  if (d.id) {
    const ver = document.createElement('a'); ver.href = '/api/documentos/' + d.id + '/archivo'; ver.target = '_blank'; ver.rel = 'noopener'; ver.textContent = ' Ver archivo';
    div.appendChild(ver);
  }
  if (d.estado === 'rechazado' && d.observaciones) {
    const o = document.createElement('div'); o.className = 'dim'; o.textContent = 'Motivo: ' + d.observaciones; div.appendChild(o);
  }
  if (d.estado === 'pendiente') {
    const caja = document.createElement('div'); caja.className = 'doc-acciones';
    const obs = document.createElement('input'); obs.type = 'text'; obs.className = 'nota-doc'; obs.maxLength = 500;
    obs.placeholder = 'Comentario (obligatorio si rechazas)'; obs.setAttribute('aria-label', 'Comentario para ' + d.etiqueta);
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn btn-mini'; ok.textContent = 'Aprobar';
    const no = document.createElement('button'); no.type = 'button'; no.className = 'btn btn-peligro btn-mini'; no.textContent = 'Rechazar';
    ok.addEventListener('click', () => revisarDoc(d.id, 'aprobado', obs.value));
    no.addEventListener('click', () => revisarDoc(d.id, 'rechazado', obs.value));
    caja.append(obs, ok, no); div.appendChild(caja);
  }
  return div;
}

function tarjeta(i) {
  const t = document.createElement('article'); t.className = 'tarjeta persona';
  const cab = document.createElement('div'); cab.className = 'persona-cab';
  const nom = document.createElement('div');
  const n = document.createElement('b'); n.textContent = i.nombre || i.correo;
  const c = document.createElement('div'); c.className = 'dim';
  c.textContent = i.correo + (i.boleta ? ' · ' + i.boleta : '') + ' · ' + (i.rol === 'externo' ? 'Externo' : 'Alumno IPN');
  nom.append(n, c);
  const der = document.createElement('div'); der.className = 'persona-der';
  const f = document.createElement('span'); f.className = 'pastilla'; f.textContent = i.folio; der.appendChild(f);
  if (i.conBeca) { const b = document.createElement('span'); b.className = 'pastilla pastilla-amarilla'; b.textContent = 'Beca'; der.appendChild(b); }
  cab.append(nom, der);
  const gr = document.createElement('p'); gr.className = 'dim'; gr.textContent = (i.gruposDetalle || []).map((g) => g.etiqueta).join('  |  ');
  t.append(cab, gr);
  if (i.cancelada) {
    const p = document.createElement('span'); p.className = 'pastilla pastilla-rosa'; p.textContent = 'Lugar liberado'; t.appendChild(p);
  } else for (const d of i.documentos) t.appendChild(bloqueDoc(d));
  return t;
}

function filtradas() {
  const q = $('buscar').value.trim().toLowerCase(), g = $('grupo').value;
  return todas.filter((i) => clasificar(i) === pestana
    && (!g || (i.gruposDetalle || []).some((x) => String(x.id) === g))
    && (!q || [i.nombre, i.correo, i.boleta, i.folio].some((v) => v && String(v).toLowerCase().includes(q))));
}

function pintar() {
  for (const k of ['revisar', 'incompletos', 'liberados']) $('c-' + k).textContent = todas.filter((i) => clasificar(i) === k).length;
  for (const b of document.querySelectorAll('.pestana')) b.classList.toggle('activa', b.dataset.tab === pestana);
  const lista = filtradas();
  const caja = $('lista'); caja.innerHTML = '';
  for (const i of lista.slice(0, visibles)) caja.appendChild(tarjeta(i));
  $('vacio').hidden = lista.length > 0;
  $('vacio').textContent = ($('buscar').value || $('grupo').value) ? 'Nadie coincide con ese filtro.' : VACIO[pestana];
  $('mas').hidden = lista.length <= visibles;
}

function llenarGrupos() {
  const sel = $('grupo'), actual = sel.value, vistos = new Map();
  for (const i of todas) for (const g of (i.gruposDetalle || [])) vistos.set(String(g.id), g.etiqueta);
  sel.innerHTML = '<option value="">Todos los grupos</option>';
  for (const [id, et] of [...vistos].sort((a, b) => a[1].localeCompare(b[1], 'es'))) {
    const o = document.createElement('option'); o.value = id; o.textContent = et; sel.appendChild(o);
  }
  sel.value = vistos.has(actual) ? actual : '';
}

async function cargar() {
  const r = await api('/api/admin/inscripciones');
  todas = r.ok ? r.datos.inscripciones : [];
  llenarGrupos(); pintar();
}

for (const b of document.querySelectorAll('.pestana')) b.addEventListener('click', () => { pestana = b.dataset.tab; visibles = POR_PAGINA; pintar(); });
$('buscar').addEventListener('input', () => { visibles = POR_PAGINA; pintar(); });
$('grupo').addEventListener('change', () => { visibles = POR_PAGINA; pintar(); });
$('mas').addEventListener('click', () => { visibles += POR_PAGINA; pintar(); });
$('liberar').addEventListener('click', async () => {
  const r = await api('/api/admin/liberar-vencidas', { method: 'POST' });
  aviso(r.ok ? (r.datos.liberadas ? 'Se liberaron ' + r.datos.liberadas + ' lugar(es).' : 'No hay lugares vencidos por liberar.') : 'No se pudo liberar.', r.ok);
  cargar();
});

(async () => { const u = await iniciarPagina(['administrador']); if (u) cargar(); })();
