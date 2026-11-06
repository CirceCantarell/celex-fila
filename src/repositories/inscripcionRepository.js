// Acceso a datos de la inscripcion. Solo consultas SQL.
// La inscripcion corre en UNA transaccion con el mismo candado de la fila,
// asi el turno, el cupo y la beca se revisan y se guardan sin carreras.
const { CANDADO_FILA } = require('./filaRepository');

const COLUMNAS_GRUPO =
  `g.id, g.curso, g.nivel, g.nombre_grupo AS "nombreGrupo", g.modalidad,
   to_char(g.hora_inicio, 'HH24:MI') AS "horaInicio", to_char(g.hora_fin, 'HH24:MI') AS "horaFin",
   to_char(g.fecha_inicio, 'YYYY-MM-DD') AS "fechaInicio", g.docente AS "docenteNombre",
   g.cupo_total AS "cupoTotal", g.cupo_ocupado AS "cupoOcupado",
   g.cupo_becas AS "cupoBecas", g.becas_ocupadas AS "becasOcupadas", g.activo`;

const SQL = {
  turnoVigente:
    `SELECT id, EXTRACT(EPOCH FROM (expira_en - NOW()))::int AS "segundosRestantes"
       FROM turnos
      WHERE usuario_id = $1 AND tramite = 'inscripcion' AND estado = 'atendiendo' AND expira_en > NOW()`,
  periodoAbierto:
    `SELECT id, nombre FROM vista_periodos WHERE estado = 'abierto' ORDER BY fecha_apertura DESC LIMIT 1`,
  yaInscrito:
    `SELECT 1 FROM inscripciones WHERE usuario_id = $1 AND periodo_id = $2 AND estado IN ('confirmada','inscrita')`,
  aprobados:
    `SELECT DISTINCT nivel FROM historial_academico WHERE usuario_id = $1 AND resultado = 'aprobado'`,
  oferta:
    `SELECT ${COLUMNAS_GRUPO}
       FROM grupos g
      WHERE g.activo AND g.cupo_ocupado < g.cupo_total AND g.fecha_inicio >= CURRENT_DATE
      ORDER BY g.curso, g.nivel, g.nombre_grupo`,
  gruposBloqueados:
    `SELECT ${COLUMNAS_GRUPO} FROM grupos g WHERE g.id = ANY($1::int[]) ORDER BY g.id FOR UPDATE`,
  crearInscripcion:
    `INSERT INTO inscripciones (usuario_id, periodo_id, folio, codigo_qr, con_beca)
     VALUES ($1, $2, $3, $4, $5) ON CONFLICT (folio) DO NOTHING RETURNING id`,
  agregarGrupo:
    `INSERT INTO inscripcion_materias (inscripcion_id, grupo_id) VALUES ($1, $2)`,
  ocuparLugar:
    `UPDATE grupos SET cupo_ocupado = cupo_ocupado + 1,
                       becas_ocupadas = becas_ocupadas + CASE WHEN $2::boolean THEN 1 ELSE 0 END
      WHERE id = $1`,
  cerrarTurno:
    `UPDATE turnos SET estado = 'atendido' WHERE id = $1`,
  log:
    `INSERT INTO turnos_log (turno_id, evento, detalle) VALUES ($1, 'salida', 'Completo su inscripcion')`
};

function crearInscripcionRepository(pool) {
  return {
    SQL,

    async turnoVigente(usuarioId) { return (await pool.query(SQL.turnoVigente, [usuarioId])).rows[0] || null; },
    async periodoAbierto() { return (await pool.query(SQL.periodoAbierto)).rows[0] || null; },
    async yaInscrito(usuarioId, periodoId) { return (await pool.query(SQL.yaInscrito, [usuarioId, periodoId])).rows.length > 0; },
    async niveles_aprobados(usuarioId) { return (await pool.query(SQL.aprobados, [usuarioId])).rows.map((r) => r.nivel); },
    async oferta() { return (await pool.query(SQL.oferta)).rows; },

    // fn recibe un objeto con las operaciones, ya dentro de la transaccion
    async transaccion(fn) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        await c.query('SELECT pg_advisory_xact_lock($1)', [CANDADO_FILA]);
        const ops = {
          turnoVigente: async (u) => (await c.query(SQL.turnoVigente, [u])).rows[0] || null,
          periodoAbierto: async () => (await c.query(SQL.periodoAbierto)).rows[0] || null,
          yaInscrito: async (u, p) => (await c.query(SQL.yaInscrito, [u, p])).rows.length > 0,
          nivelesAprobados: async (u) => (await c.query(SQL.aprobados, [u])).rows.map((r) => r.nivel),
          gruposBloqueados: async (ids) => (await c.query(SQL.gruposBloqueados, [ids])).rows,
          crearInscripcion: async (u, p, folio, qr, beca) => (await c.query(SQL.crearInscripcion, [u, p, folio, qr, beca])).rows[0] || null,
          agregarGrupo: (insId, gId) => c.query(SQL.agregarGrupo, [insId, gId]),
          ocuparLugar: (gId, beca) => c.query(SQL.ocuparLugar, [gId, beca]),
          cerrarTurno: async (turnoId) => { await c.query(SQL.cerrarTurno, [turnoId]); await c.query(SQL.log, [turnoId]); }
        };
        const r = await fn(ops);
        await c.query('COMMIT');
        return r;
      } catch (err) {
        await c.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        c.release();
      }
    }
  };
}

module.exports = crearInscripcionRepository;
