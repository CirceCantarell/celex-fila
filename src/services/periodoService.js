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
    }
  };
}
module.exports = crearPeriodoService;
