const SQL = {
  listar:
    `SELECT id, nombre, estado, fecha_apertura AS "fechaApertura", fecha_cierre AS "fechaCierre", observaciones
       FROM vista_periodos ORDER BY fecha_apertura DESC`,
  crear:
    `INSERT INTO periodos_inscripcion (nombre, fecha_apertura, fecha_cierre, observaciones, modificado_por)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`
};
SQL.obtener = `SELECT id, nombre, estado, fecha_apertura AS "fechaApertura", fecha_cierre AS "fechaCierre", observaciones
       FROM vista_periodos WHERE id = $1`;
SQL.ajustar = `UPDATE periodos_inscripcion SET fecha_apertura = $2, fecha_cierre = $3, observaciones = $4, modificado_por = $5 WHERE id = $1`;
function crearPeriodoRepository(pool) {
  return {
    SQL,
    async listar() { return (await pool.query(SQL.listar)).rows; },
    async obtener(id) { return (await pool.query(SQL.obtener, [id])).rows[0] || null; },
    async ajustar(id, d, adminId) { await pool.query(SQL.ajustar, [id, d.fechaApertura, d.fechaCierre, d.observaciones, adminId]); },
    async crear(d, adminId) {
      return (await pool.query(SQL.crear, [d.nombre, d.fechaApertura, d.fechaCierre, d.observaciones || null, adminId])).rows[0].id;
    }
  };
}
module.exports = crearPeriodoRepository;
