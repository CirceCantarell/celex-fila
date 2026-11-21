const $ = (id) => document.getElementById(id);
const dia = (iso) => String(iso).slice(0, 10).split('-').reverse().join('/');

$('imprimir').addEventListener('click', () => window.print());

$('reintentar').addEventListener('click', () => cargarHoja());
async function cargarHoja() {
  $('error').hidden = true; $('reintentar').hidden = true;
  const s = await api('/api/auth/yo');
  if (!s.ok && s.status !== 0) { location.href = '/login.html'; return; }
  const r = s.ok ? await api('/api/documentos/hoja') : s;
  if (!r.ok) {
    const e = $('error'); e.textContent = (r.datos && r.datos.error) || 'No se pudo generar el comprobante.'; e.hidden = false;
    $('reintentar').hidden = false; return;   // se puede volver a intentar sin recargar
  }
  const h = r.datos;
  $('h-folio').textContent = h.folio;
  $('h-periodo').textContent = h.periodo;
  $('h-nombre').textContent = h.persona.nombre;
  $('h-correo').textContent = h.persona.correo;
  $('h-boleta').textContent = h.persona.boleta || '—';
  $('h-carrera').textContent = h.persona.carrera || '—';
  $('h-telefono').textContent = h.persona.telefono || '—';
  $('h-beca').textContent = h.conBeca ? 'Sí (se confirma con kardex)' : 'No';
  const cuerpo = $('h-grupos');
  for (const g of h.grupos) {
    const tr = document.createElement('tr');
    for (const t of [g.curso + ' ' + g.nivelNombre, g.nombreGrupo, g.modalidad === 'intensivo' ? 'Intensivo' : 'Sabatino', g.horaInicio + ' a ' + g.horaFin, dia(g.fechaInicio)]) {
      const td = document.createElement('td'); td.textContent = t; tr.appendChild(td);
    }
    cuerpo.appendChild(tr);
  }
  // el QR solo existe si el servidor tiene instalado el paquete "qrcode"; si no, se queda el folio
  const qr = $('h-qr');
  qr.addEventListener('load', () => { qr.hidden = false; });
  qr.src = '/api/documentos/qr.svg';
  $('hoja').hidden = false;
}
cargarHoja();
