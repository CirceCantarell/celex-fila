const { ErrorApp } = require('../errores');

function crearBecaService({ repo }) {
  async function persona(correo) {
    const p = await repo.buscarPersona(correo);
    if (!p || !['alumno', 'externo'].includes(p.rol)) throw new ErrorApp(404, 'No hay un alumno con ese correo.');
    return p;
  }
  return {
    listar: () => repo.listar(),
    async aprobar(correo, adminId) {
      const p = await persona(correo);
      if (await repo.yaAprobada(p.id)) throw new ErrorApp(409, 'Esa persona ya tiene la beca aprobada.');
      await repo.aprobar(p.id, adminId);
      return { nombre: p.nombre };
    },
    async quitar(correo, adminId) {
      const p = await persona(correo);
      await repo.quitar(p.id, adminId);
    }
  };
}
module.exports = crearBecaService;
