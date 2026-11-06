// Consultas de lo que ve cada persona inscrita: su inscripcion y su historial.
const SQL = {
  ultimaInscripcion:
    `SELECT i.id, i.folio, i.con_beca AS "conBeca", i.estado,
            to_char(i.fecha, 'YYYY-MM-DD') AS fecha, p.nombre AS periodo
       FROM inscripciones i JOIN periodos_inscripcion p ON p.id = i.periodo_id
      WHERE i.usuario_id = $1 AND i.estado IN ('confirmada','inscrita')
      ORDER BY i.fecha DESC, i.id DESC LIMIT 1`,
  gruposDeInscripcion:
    `SELECT g.curso, g.nivel, g.nombre_grupo AS "nombreGrupo", g.modalidad,
            to_char(g.hora_inicio, 'HH24:MI') AS "horaInicio", to_char(g.hora_fin, 'HH24:MI') AS "horaFin",
            to_char(g.fecha_inicio, 'YYYY-MM-DD') AS "fechaInicio", g.docente AS "docenteNombre"
       FROM inscripcion_materias im JOIN grupos g ON g.id = im.grupo_id
      WHERE im.inscripcion_id = $1 ORDER BY g.curso, g.nivel`,
  historial:
    `SELECT nivel, periodo, calificacion, resultado
       FROM historial_academico WHERE usuario_id = $1 ORDER BY periodo DESC, id DESC`
};

function crearAlumnoRepository(pool) {
  return {
    SQL,
    async miInscripcion(usuarioId) {
      const r = await pool.query(SQL.ultimaInscripcion, [usuarioId]);
      if (!r.rows[0]) return null;
      const grupos = (await pool.query(SQL.gruposDeInscripcion, [r.rows[0].id])).rows;
      const { id, ...resto } = r.rows[0];
      return { ...resto, grupos };
    },
    async historial(usuarioId) { return (await pool.query(SQL.historial, [usuarioId])).rows; }
  };
}
module.exports = crearAlumnoRepository;
