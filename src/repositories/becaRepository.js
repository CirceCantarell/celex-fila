const SQL = {
  buscarPersona:
    `SELECT u.id, u.rol, COALESCE(a.nombre_completo, e.nombre_completo) AS nombre
       FROM usuarios u
       LEFT JOIN perfiles_alumno a ON a.usuario_id = u.id
       LEFT JOIN perfiles_externo e ON e.usuario_id = u.id
      WHERE u.correo = $1`,
  yaAprobada:
    `SELECT 1 FROM documentos WHERE usuario_id = $1 AND tipo = 'constancia_beca' AND estado = 'aprobado'`,
  aprobar:
    `INSERT INTO documentos (usuario_id, tipo, archivo_url, estado, revisado_por, revisado_en)
     VALUES ($1, 'constancia_beca', 'sin-archivo', 'aprobado', $2, NOW())`,
  quitar:
    `UPDATE documentos SET estado = 'rechazado', revisado_por = $2, revisado_en = NOW()
      WHERE usuario_id = $1 AND tipo = 'constancia_beca' AND estado = 'aprobado'`,
  listar:
    `SELECT u.correo, COALESCE(a.nombre_completo, e.nombre_completo) AS nombre
       FROM documentos d JOIN usuarios u ON u.id = d.usuario_id
       LEFT JOIN perfiles_alumno a ON a.usuario_id = u.id
       LEFT JOIN perfiles_externo e ON e.usuario_id = u.id
      WHERE d.tipo = 'constancia_beca' AND d.estado = 'aprobado' ORDER BY nombre`
};
function crearBecaRepository(pool) {
  return {
    SQL,
    async buscarPersona(correo) { return (await pool.query(SQL.buscarPersona, [correo])).rows[0] || null; },
    async yaAprobada(id) { return (await pool.query(SQL.yaAprobada, [id])).rows.length > 0; },
    async aprobar(id, adminId) { await pool.query(SQL.aprobar, [id, adminId]); },
    async quitar(id, adminId) { await pool.query(SQL.quitar, [id, adminId]); },
    async listar() { return (await pool.query(SQL.listar)).rows; }
  };
}
module.exports = crearBecaRepository;
