// Acceso a datos de la fila virtual. Solo consultas SQL.
// Todo lo que cambia la fila corre dentro de una transaccion con un candado,
// para que dos personas consultando al mismo tiempo no se salten el orden.
const CANDADO_FILA = 7001;

const SQL = {
  periodoVigente:
    `SELECT id, nombre, estado, fecha_apertura AS "fechaApertura", fecha_cierre AS "fechaCierre"
       FROM vista_periodos
      WHERE estado IN ('abierto', 'proximamente')
      ORDER BY (estado = 'abierto') DESC, fecha_apertura ASC LIMIT 1`,

  yaInscrito:
    `SELECT 1 FROM inscripciones WHERE usuario_id = $1 AND periodo_id = $2 AND estado IN ('confirmada','inscrita')`,

  turnoActivo:
    `SELECT id, numero, estado FROM turnos
      WHERE usuario_id = $1 AND tramite = 'inscripcion' AND estado IN ('espera', 'atendiendo')`,

  ultimoTurno:
    `SELECT numero, estado FROM turnos
      WHERE usuario_id = $1 AND tramite = 'inscripcion' AND creado_en >= $2
      ORDER BY id DESC LIMIT 1`,

  crearTurno:
    `INSERT INTO turnos (usuario_id, numero)
     VALUES ($1, (SELECT COALESCE(MAX(numero), 0) + 1 FROM turnos WHERE tramite = 'inscripcion'))
     RETURNING id`,

  log:
    `INSERT INTO turnos_log (turno_id, evento, detalle) VALUES ($1, $2, $3)`,

  // Latido: cada consulta renueva ultimo_contacto. Devuelve si estaba marcado como desconectado.
  tocar:
    `UPDATE turnos t SET ultimo_contacto = NOW(), desconectado_en = NULL
       FROM (SELECT id, desconectado_en AS antes FROM turnos WHERE id = $1 FOR UPDATE) a
      WHERE t.id = a.id
  RETURNING (a.antes IS NOT NULL) AS "estabaDesconectado"`,

  marcarDesconectados:
    `WITH d AS (
       UPDATE turnos SET desconectado_en = NOW()
        WHERE tramite = 'inscripcion' AND estado = 'espera' AND desconectado_en IS NULL
          AND ultimo_contacto < NOW() - make_interval(secs => $1::int)
    RETURNING id)
     INSERT INTO turnos_log (turno_id, evento, detalle) SELECT id, 'desconexion', 'Sin consultar la fila' FROM d`,

  sacarAbandonados:
    `WITH a AS (
       UPDATE turnos SET estado = 'cancelado'
        WHERE tramite = 'inscripcion' AND estado = 'espera' AND desconectado_en IS NOT NULL
          AND desconectado_en < NOW() - make_interval(mins => $1::int)
    RETURNING id)
     INSERT INTO turnos_log (turno_id, evento, detalle) SELECT id, 'salida', 'Salio por desconexion prolongada' FROM a`,

  expirar:
    `WITH e AS (
       UPDATE turnos SET estado = 'expirado'
        WHERE tramite = 'inscripcion' AND estado = 'atendiendo' AND expira_en <= NOW()
    RETURNING id)
     INSERT INTO turnos_log (turno_id, evento, detalle) SELECT id, 'expiracion', 'Se acabo el tiempo del turno' FROM e`,

  promover:
    `WITH libres AS (
       SELECT GREATEST($1::int - COUNT(*), 0)::int AS n
         FROM turnos WHERE tramite = 'inscripcion' AND estado = 'atendiendo'),
     candidatos AS (
       SELECT id FROM turnos
        WHERE tramite = 'inscripcion' AND estado = 'espera' AND desconectado_en IS NULL
        ORDER BY numero LIMIT (SELECT n FROM libres)),
     p AS (
       UPDATE turnos SET estado = 'atendiendo', llamado_en = NOW(),
                         expira_en = NOW() + make_interval(mins => $2::int)
        WHERE id IN (SELECT id FROM candidatos)
    RETURNING id)
     INSERT INTO turnos_log (turno_id, evento, detalle) SELECT id, 'llamada', 'Le toca inscribirse' FROM p`,

  detalleTurno:
    `SELECT t.numero, t.estado,
            (SELECT COUNT(*) FROM turnos x
              WHERE x.tramite = 'inscripcion' AND x.estado = 'espera'
                AND x.desconectado_en IS NULL AND x.numero <= t.numero)::int AS posicion,
            GREATEST(0, CEIL(EXTRACT(EPOCH FROM (t.expira_en - NOW()))))::int AS "segundosRestantes"
       FROM turnos t WHERE t.id = $1`,

  cancelar:
    `UPDATE turnos SET estado = 'cancelado' WHERE id = $1 AND estado IN ('espera', 'atendiendo')`
};

function crearFilaRepository(pool) {
  async function conCandado(fn) {
    const cliente = await pool.connect();
    try {
      await cliente.query('BEGIN');
      await cliente.query('SELECT pg_advisory_xact_lock($1)', [CANDADO_FILA]);
      const r = await fn(cliente);
      await cliente.query('COMMIT');
      return r;
    } catch (err) {
      await cliente.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      cliente.release();
    }
  }

  return {
    SQL,
    conCandado,

    async periodoVigente() { return (await pool.query(SQL.periodoVigente)).rows[0] || null; },
    async yaInscrito(usuarioId, periodoId) { return (await pool.query(SQL.yaInscrito, [usuarioId, periodoId])).rows.length > 0; },
    async ultimoTurno(usuarioId, desde) { return (await pool.query(SQL.ultimoTurno, [usuarioId, desde])).rows[0] || null; },

    // Las siguientes reciben el cliente de la transaccion (c)
    async turnoActivo(c, usuarioId) { return (await c.query(SQL.turnoActivo, [usuarioId])).rows[0] || null; },
    async crearTurno(c, usuarioId) {
      const id = (await c.query(SQL.crearTurno, [usuarioId])).rows[0].id;
      await c.query(SQL.log, [id, 'ingreso', 'Tomo turno']);
      return id;
    },
    async tocar(c, id) {
      const r = (await c.query(SQL.tocar, [id])).rows[0];
      const volvio = !!(r && r.estabaDesconectado);
      if (volvio) await c.query(SQL.log, [id, 'reconexion', 'Volvio a consultar la fila']);
      return volvio;
    },
    async avanzar(c, cfg) {
      await c.query(SQL.marcarDesconectados, [cfg.SEGUNDOS_DESCONEXION]);
      await c.query(SQL.sacarAbandonados, [cfg.MINUTOS_ABANDONO]);
      await c.query(SQL.expirar);
      await c.query(SQL.promover, [cfg.MAX_ATENDIENDO, cfg.MINUTOS_TURNO]);
    },
    async detalleTurno(c, id) { return (await c.query(SQL.detalleTurno, [id])).rows[0]; },
    async cancelar(c, id) {
      await c.query(SQL.cancelar, [id]);
      await c.query(SQL.log, [id, 'cancelacion', 'Salio de la fila']);
    }
  };
}

module.exports = crearFilaRepository;
module.exports.CANDADO_FILA = CANDADO_FILA;
