const { ErrorApp } = require('../errores');

function crearPeriodoService({ repo }) {
  return {
    listar: () => repo.listar(),
    async crear(datos, adminId) {
      // Dos periodos no deben traslaparse: la fila usa el periodo vigente.
      const existentes = await repo.listar();
      const ini = new Date(datos.fechaApertura), fin = new Date(datos.fechaCierre);
      if (existentes.some((p) => ini < new Date(p.fechaCierre) && fin > new Date(p.fechaApertura))) {
        throw new ErrorApp(409, 'Ese periodo se traslapa con otro que ya existe.');
      }
      return { id: await repo.crear(datos, adminId) };
    },
    // Ajuste excepcional de fechas: devuelve lo anterior y lo nuevo para que quede claro que cambio
    async ajustar(id, datos, adminId) {
      const actual = await repo.obtener(id);
      if (!actual) throw new ErrorApp(404, 'No existe ese periodo.');
      if (actual.estado === 'cerrado') throw new ErrorApp(409, 'Ese periodo ya cerró; no se puede ajustar.');
      const ini = new Date(datos.fechaApertura), fin = new Date(datos.fechaCierre);
      const otros = (await repo.listar()).filter((p) => p.id !== Number(id));
      if (otros.some((p) => ini < new Date(p.fechaCierre) && fin > new Date(p.fechaApertura))) {
        throw new ErrorApp(409, 'Esas fechas se traslapan con otro periodo.');
      }
      await repo.ajustar(id, datos, adminId);
      return { anterior: { fechaApertura: actual.fechaApertura, fechaCierre: actual.fechaCierre }, nuevo: { fechaApertura: datos.fechaApertura, fechaCierre: datos.fechaCierre } };
    }
  };
}
module.exports = crearPeriodoService;
