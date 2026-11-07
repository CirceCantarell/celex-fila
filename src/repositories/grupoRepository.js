// Acceso a datos de grupos, docentes y calificaciones. Solo consultas SQL.
const { ErrorApp } = require('../errores');

const SQL = {
  listarDocentes:
    `SELECT u.id, d.nombre_completo AS nombre, d.numero_empleado AS "numeroEmpleado"
       FROM usuarios u JOIN perfiles_docente d ON d.usuario_id = u.id
      WHERE u.activo ORDER BY d.nombre_completo`,

  buscarDocente:
    `SELECT u.id, d.nombre_completo AS nombre
       FROM usuarios u JOIN perfiles_docente d ON d.usuario_id = u.id
      WHERE u.id = $1 AND u.activo AND u.rol = 'docente'`,

  columnasGrupo:
    `g.id, g.curso, g.nivel, g.nombre_grupo AS "nombreGrupo", g.modalidad,
     to_char(g.hora_inicio, 'HH24:MI') AS "horaInicio", to_char(g.hora_fin, 'HH24:MI') AS "horaFin",
     to_char(g.fecha_inicio, 'YYYY-MM-DD') AS "fechaInicio",
     g.cupo_total AS "cupoTotal", g.cupo_ocupado AS "cupoOcupado",
     g.cupo_becas AS "cupoBecas", g.becas_ocupadas AS "becasOcupadas",
     g.activo, g.docente_id AS "docenteId", g.docente AS "docenteNombre"`,

  crearGrupo:
    `INSERT INTO grupos (curso, nivel, nombre_grupo, docente, docente_id, modalidad,
                        hora_inicio, hora_fin, fecha_inicio, cupo_total, cupo_becas)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::int, LEAST(2, $10::int))
     RETURNING id`,

  asignarDocente:
    `UPDATE grupos SET docente_id = $2, docente = $3 WHERE id = $1 RETURNING id`,

  // Una fila por cada alumno inscrito (con documentos aprobados) en el grupo, con su calificacion si ya existe.
  alumnosDeGrupo:
    `SELECT u.id AS "usuarioId",
            COALESCE(a.nombre_completo, d.nombre_completo, e.nombre_completo) AS nombre,
            a.boleta, p.nombre AS periodo, i.con_beca AS "conBeca",
            h.calificacion, h.resultado
       FROM inscripcion_materias im
       JOIN inscripciones i ON i.id = im.inscripcion_id AND i.estado = 'inscrita'
       JOIN periodos_inscripcion p ON p.id = i.periodo_id
       JOIN usuarios u ON u.id = i.usuario_id
       JOIN grupos g ON g.id = im.grupo_id
       LEFT JOIN perfiles_alumno  a ON a.usuario_id = u.id
       LEFT JOIN perfiles_docente d ON d.usuario_id = u.id
       LEFT JOIN perfiles_externo e ON e.usuario_id = u.id
       LEFT JOIN historial_academico h
              ON h.usuario_id = u.id AND h.periodo = p.nombre
             AND h.nivel = $2
      WHERE im.grupo_id = $1
      ORDER BY nombre`,

  guardarCalificacion:
    `INSERT INTO historial_academico (usuario_id, nivel, periodo, calificacion)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (usuario_id, nivel, periodo) DO UPDATE SET calificacion = EXCLUDED.calificacion`
};

function crearGrupoRepository(pool) {
  return {
    SQL,

    async listarDocentes() { return (await pool.query(SQL.listarDocentes)).rows; },
    async buscarDocente(id) { return (await pool.query(SQL.buscarDocente, [id])).rows[0] || null; },

    async listarGrupos({ docenteId } = {}) {
      const filtro = docenteId ? 'WHERE g.docente_id = $1' : '';
      const sql = `SELECT ${SQL.columnasGrupo} FROM grupos g ${filtro}
                    ORDER BY g.curso, g.nivel, g.nombre_grupo`;
      return (await pool.query(sql, docenteId ? [docenteId] : [])).rows;
    },

    async obtenerGrupo(id) {
      const r = await pool.query(`SELECT ${SQL.columnasGrupo} FROM grupos g WHERE g.id = $1`, [id]);
      return r.rows[0] || null;
    },

    async crearGrupo(d, docenteNombre) {
      try {
        const r = await pool.query(SQL.crearGrupo, [
          d.curso, d.nivel, d.nombreGrupo, docenteNombre.slice(0, 100), d.docenteId, d.modalidad,
          d.horaInicio, d.horaFin, d.fechaInicio, d.cupoTotal]);
        return r.rows[0].id;
      } catch (err) {
        if (err.code === '23505') throw new ErrorApp(409, 'Ya existe ese grupo en esa modalidad.');
        throw err;
      }
    },

    async asignarDocente(grupoId, docenteId, nombre) {
      const r = await pool.query(SQL.asignarDocente, [grupoId, docenteId, nombre.slice(0, 100)]);
      return r.rowCount > 0;
    },

    async alumnosDeGrupo(grupoId, etiquetaNivel) { return (await pool.query(SQL.alumnosDeGrupo, [grupoId, etiquetaNivel])).rows; },

    // Guarda todas las calificaciones juntas: o se guardan todas o ninguna.
    async guardarCalificaciones(items) {
      const cliente = await pool.connect();
      try {
        await cliente.query('BEGIN');
        for (const it of items) {
          await cliente.query(SQL.guardarCalificacion, [it.usuarioId, it.nivel, it.periodo, it.calificacion]);
        }
        await cliente.query('COMMIT');
      } catch (err) {
        await cliente.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        cliente.release();
      }
    }
  };
}

module.exports = crearGrupoRepository;
