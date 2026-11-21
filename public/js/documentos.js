const $ = (id) => document.getElementById(id);
const ESTADO = { pendiente: ['En revisión', 'pastilla-amarilla'], aprobado: ['Aprobado', 'pastilla-verde'], rechazado: ['Rechazado', 'pastilla-rosa'] };
const fecha = (iso) => new Date(iso).toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' });
let ventanaAbierta = false;

function aviso(texto, ok) { const m = $('msg'); m.textContent = texto; m.className = 'mensaje ' + (ok ? 'ok' : 'mal'); m.hidden = false; }

async function subir(tipo, archivo, boton) {
  if (!archivo) { aviso('Elige un archivo primero.', false); return; }
  if (archivo.size > 5 * 1024 * 1024) { aviso('El archivo pesa más de 5 MB.', false); return; }
  boton.disabled = true;
  try {
    // el archivo viaja tal cual en el cuerpo de la peticion; el servidor revisa su contenido real
    const r = await fetchConReintentos('/api/documentos/' + tipo, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/octet-stream' }, body: archivo });
    if (!r) { aviso('No hubo conexión con el servidor. Tu archivo sigue seleccionado; vuelve a intentar.', false); boton.disabled = false; return; }
    let d = null; try { d = await r.json(); } catch (e) { /* sin cuerpo */ }
    if (!r.ok) { aviso((d && d.error) || 'No se pudo subir el archivo.', false); boton.disabled = false; return; }
    aviso('Archivo enviado. La administración lo revisará.', true);
    cargar();
  } catch (e) { aviso('No hubo conexión con el servidor.', false); boton.disabled = false; }
}

function tarjeta(d) {
  const t = document.createElement('article'); t.className = 'tarjeta doc-tarjeta';
  const h = document.createElement('h3'); h.textContent = d.etiqueta;
  const p = document.createElement('p');
  const pil = document.createElement('span');
  const [txt, clase] = d.subido ? ESTADO[d.subido.estado] : ['Pendiente', ''];
  pil.className = 'pastilla ' + clase; pil.textContent = txt; p.appendChild(pil);
  t.append(h, p);
  if (d.subido) {
    const ver = document.createElement('p'); const a = document.createElement('a');
    a.href = '/api/documentos/' + d.subido.id + '/archivo'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Ver lo que subí';
    ver.appendChild(a); t.appendChild(ver);
    if (d.subido.estado === 'rechazado' && d.subido.observaciones) {
      const o = document.createElement('p'); o.textContent = 'Motivo: ' + d.subido.observaciones; t.appendChild(o);
    }
  }
  const puede = ventanaAbierta && (!d.subido || d.subido.estado === 'rechazado');
  if (puede) {
    const cont = document.createElement('div'); cont.className = 'acciones';
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
    f.setAttribute('aria-label', 'Archivo para ' + d.etiqueta);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-mini'; b.textContent = d.subido ? 'Subir de nuevo' : 'Subir';
    b.disabled = true;
    const info = document.createElement('span'); info.className = 'nota-grupo';
    const quitar = document.createElement('button'); quitar.type = 'button'; quitar.className = 'btn btn-sec btn-mini'; quitar.textContent = 'Quitar'; quitar.hidden = true;
    // antes de enviar se muestra el nombre del archivo y se puede cambiar o quitar
    f.addEventListener('change', () => {
      const a = f.files[0];
      info.textContent = a ? a.name + ' (' + (a.size / 1024 / 1024 >= 1 ? (a.size / 1024 / 1024).toFixed(1) + ' MB' : Math.ceil(a.size / 1024) + ' KB') + ')' : '';
      b.disabled = !a; quitar.hidden = !a;
    });
    quitar.addEventListener('click', () => { f.value = ''; info.textContent = ''; b.disabled = true; quitar.hidden = true; });
    b.addEventListener('click', () => subir(d.tipo, f.files[0], b));
    cont.append(f, info, quitar, b); t.appendChild(cont);
  }
  return t;
}

async function cargar() {
  const r = await api('/api/documentos/mio');
  const intro = $('intro'), caja = $('docs'); caja.innerHTML = '';
  if (!r.ok) {
    intro.textContent = (r.datos && r.datos.error) || 'No se pudieron cargar tus documentos.';
    $('aviso').hidden = true; $('hoja-caja').hidden = true; return;
  }
  const e = r.datos, v = e.ventana;
  ventanaAbierta = !e.cancelada && !e.inscrita && v.estado === 'abierta';
  intro.textContent = 'Preinscripción ' + e.folio + ' · periodo ' + e.periodo + (e.conBeca ? ' · con beca' : '');
  const av = $('aviso');
  av.hidden = false;
  if (e.inscrita) av.textContent = '¡Listo! Tus documentos están aprobados y ya estás inscrito.';
  else if (e.cancelada) av.textContent = 'Tu lugar se liberó porque no entregaste tus documentos a tiempo.';
  else if (v.estado === 'antes') av.textContent = 'Podrás subir tus documentos cuando termine la preinscripción (' + fecha(v.desde) + ').';
  else if (v.estado === 'abierta') av.textContent = 'Sube tus documentos antes del ' + fecha(v.hasta) + ' o tu lugar se liberará.';
  else av.textContent = 'El plazo para subir documentos terminó el ' + fecha(v.hasta) + '.';
  $('hoja-caja').hidden = e.cancelada || e.inscrita;
  for (const d of e.documentos) caja.appendChild(tarjeta(d));
}

(async () => {
  const u = await iniciarPagina(['alumno', 'externo']);
  if (u) cargar();
})();
