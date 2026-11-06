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
})();
