const SQL = {
  listar:
    `SELECT id, nombre, estado, fecha_apertura AS "fechaApertura", fecha_cierre AS "fechaCierre", observaciones
       FROM vista_periodos ORDER BY fecha_apertura DESC`,
  crear:
    `INSERT INTO periodos_inscripcion (nombre, fecha_apertura, fecha_cierre, observaciones, modificado_por)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`
};
function crearPeriodoRepository(pool) {
  return {
    SQL,
    async listar() { return (await pool.query(SQL.listar)).rows; },
    async crear(d, adminId) {
      return (await pool.query(SQL.crear, [d.nombre, d.fechaApertura, d.fechaCierre, d.observaciones || null, adminId])).rows[0].id;
    }
  };
}
module.exports = crearPeriodoRepository;
