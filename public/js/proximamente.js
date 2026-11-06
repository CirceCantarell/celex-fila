const SECCIONES = {
  fila: ['Fila virtual', 'Aquí tomarás tu turno cuando abra el periodo de inscripción.'],
  inscripcion: ['Preinscripción', 'Aquí elegirás tus grupos y confirmarás tu preinscripción.'],
  documentos: ['Documentos', 'Aquí subirás y consultarás tus documentos.'],
  historial: ['Historial', 'Aquí verás tus cursos y calificaciones anteriores.'],
  recuperar: ['Recuperar contraseña', 'Esta función estará disponible próximamente.']
};
const clave = new URLSearchParams(location.search).get('s');
const [titulo, texto] = SECCIONES[clave] || ['Próximamente', 'Esta sección se está construyendo.'];
document.getElementById('titulo').textContent = titulo;
document.getElementById('texto').textContent = texto;
document.title = 'Inscribe | ' + titulo;
document.body.dataset.activo = clave;
(async () => {
  const u = await iniciarPagina();
  if (!u) return;
})();
