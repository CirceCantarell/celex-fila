
(async () => {
  const u = await iniciarPagina(['alumno', 'externo']);
  if (!u) return;
  document.getElementById('saludo').textContent = 'Hola, ' + (u.nombreCompleto.split(/\s+/).slice(-1)[0] || '');
  document.getElementById('subtitulo').textContent = 'Este es tu resumen en Inscribe.';

  const filas = [['Correo', u.correo]];
  if (u.boleta) filas.push(['Boleta', u.boleta]);
  if (u.carrera) filas.push(['Carrera', u.carrera]);
  if (u.numeroEmpleado) filas.push(['No. de empleado', u.numeroEmpleado]);
  if (u.telefono) filas.push(['Teléfono', u.telefono]);
  if (u.ocupacion) filas.push(['Ocupación', u.ocupacion]);
  const datos = document.getElementById('datos');
  for (const [k, v] of filas) {
    const p = document.createElement('p');
    const b = document.createElement('b'); b.textContent = k + ': ';
    p.append(b, document.createTextNode(v));
    datos.appendChild(p);
  }

  const fila = await api('/api/fila/mi-turno');
  if (fila.ok) {
    const f = fila.datos, t = f.turno;
    let texto = 'Por ahora no hay un periodo de preinscripción abierto.', pastilla = 'Sin periodo';
    if (f.inscrito) { texto = 'Ya hiciste tu preinscripción.'; pastilla = 'Preinscrito'; }
    else if (f.periodo && f.periodo.estado === 'proximamente') { texto = 'La preinscripción del periodo ' + f.periodo.nombre + ' todavía no abre.'; pastilla = 'Próximamente'; }
    else if (t && t.estado === 'espera') { texto = 'Tu turno es el #' + t.numero + '. Lugar en la fila: ' + t.posicion + '.'; pastilla = 'En espera'; }
    else if (t && t.estado === 'atendiendo') { texto = '¡Es tu turno! Entra a la fila para preinscribirte.'; pastilla = 'Te toca'; }
    else if (f.periodo) { texto = 'La preinscripción del periodo ' + f.periodo.nombre + ' está abierta. Toma tu turno.'; pastilla = 'Abierto'; }
    document.getElementById('fila-texto').textContent = texto;
    document.getElementById('fila-pastilla').textContent = pastilla;
  }

  const ins = await api('/api/alumno/inscripcion');
  if (ins.ok && ins.datos.inscripcion) {
    const i = ins.datos.inscripcion;
    const caja = document.getElementById('inscripcion'); caja.innerHTML = '';
    const linea = (txt, negrita) => { const p = document.createElement('p'); if (negrita) { const b = document.createElement('b'); b.textContent = negrita; p.append(b, document.createTextNode(txt)); } else p.textContent = txt; caja.appendChild(p); };
    linea(' ' + i.folio, 'Folio:');
    linea(' ' + i.periodo, 'Periodo:');
    for (const g of i.grupos) linea(g.curso + ' ' + g.nivelNombre + ' · ' + g.nombreGrupo + ' · ' + (g.modalidad === 'intensivo' ? 'Intensivo' : 'Sabatino') + ' · ' + g.horaInicio + ' a ' + g.horaFin);
    const p = document.createElement('p'); const s = document.createElement('span');
    s.className = 'pastilla pastilla-verde'; const ya = i.estado === 'inscrita';
    s.textContent = (ya ? 'Inscrito' : 'Preinscrito') + (i.conBeca ? ' con beca' : '');
    p.appendChild(s); caja.appendChild(p);
  }

  const cont = document.getElementById('docs');
  const ESTADO = { pendiente: ['En revisión', 'pastilla-amarilla'], aprobado: ['Aprobado', 'pastilla-verde'], rechazado: ['Rechazado', 'pastilla-rosa'] };
  const dr = await api('/api/documentos/mio');
  if (!dr.ok) {
    const t = document.createElement('article'); t.className = 'tarjeta';
    const p = document.createElement('p'); p.textContent = 'Tus documentos se piden cuando termina la preinscripción.';
    t.appendChild(p); cont.appendChild(t);
  } else {
    for (const d of dr.datos.documentos) {
      const t = document.createElement('article'); t.className = 'tarjeta';
      const h = document.createElement('h3'); h.textContent = d.etiqueta;
      const p = document.createElement('p'); const s = document.createElement('span');
      const [txt, clase] = d.subido ? ESTADO[d.subido.estado] : ['Pendiente', ''];
      s.className = 'pastilla ' + clase; s.textContent = txt; p.appendChild(s);
      t.append(h, p); cont.appendChild(t);
    }
    const p = document.createElement('p'); const a = document.createElement('a'); a.href = 'documentos.html'; a.textContent = 'Ir a Documentos';
    p.appendChild(a); cont.after(p);
  }
})();
