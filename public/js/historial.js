(async () => {
  const u = await iniciarPagina(['alumno', 'externo']);
  if (!u) return;
  const r = await api('/api/alumno/historial');
  const lista = r.ok ? r.datos.historial : [];
  document.getElementById('vacio').hidden = lista.length > 0;
  const cuerpo = document.getElementById('filas');
  for (const h of lista) {
    const tr = document.createElement('tr');
    for (const t of [h.nivel, h.periodo, String(h.calificacion), h.resultado === 'aprobado' ? 'Aprobado' : 'Reprobado']) {
      const td = document.createElement('td'); td.textContent = t; tr.appendChild(td);
    }
    cuerpo.appendChild(tr);
  }
  const sit = r.ok ? r.datos.situacion || [] : [];
  document.getElementById('vacio-situacion').hidden = sit.length > 0;
  const cs = document.getElementById('situacion');
  for (const s of sit) {
    const tr = document.createElement('tr');
    const pend = s.pendientes.length > 4 ? s.pendientes.slice(0, 4).join(', ') + '… (' + s.pendientes.length + ' en total)' : s.pendientes.join(', ');
    const apr = s.aprobados.length ? s.aprobados.length + ' de ' + s.total + ': ' + s.aprobados.join(', ') : 'Ninguno';
    for (const t of [s.curso, s.actual || 'Completado', apr, pend || 'Ninguno']) { const td = document.createElement('td'); td.textContent = t; tr.appendChild(td); }
    cs.appendChild(tr);
  }
})();
