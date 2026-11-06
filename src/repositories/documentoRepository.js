// Acceso a datos de documentos y su revision. Solo consultas SQL.
const SQL = {
  inscripcionActual:
    `SELECT i.id, i.usuario_id AS "usuarioId", i.folio, i.codigo_qr AS "codigoQr", i.con_beca AS "conBeca",
            i.estado, i.fecha, p.nombre AS periodo, p.fecha_cierre AS "fechaCierre", u.rol
       FROM inscripciones i JOIN periodos_inscripcion p ON p.id = i.periodo_id JOIN usuarios u ON u.id = i.usuario_id
      WHERE i.usuario_id = $1 ORDER BY i.fecha DESC, i.id DESC LIMIT 1`,

  // La version mas reciente de cada tipo, subida despues de crearse la preinscripcion
  ultimosDocumentos:
    `SELECT DISTINCT ON (tipo) id, tipo, estado, observaciones, subido_en AS "subidoEn"
       FROM documentos WHERE usuario_id = $1 AND subido_en >= $2
      ORDER BY tipo, subido_en DESC, id DESC`,

  crearDocumento:
    `INSERT INTO documentos (usuario_id, tipo, archivo_url) VALUES ($1, $2, $3) RETURNING id`,

  obtenerDocumento:
    `SELECT id, usuario_id AS "usuarioId", tipo, archivo_url AS "archivoUrl", estado FROM documentos WHERE id = $1`,

  revisar:
    `UPDATE documentos SET estado = $2, observaciones = $3, revisado_por = $4, revisado_en = NOW()
      WHERE id = $1 AND estado = 'pendiente' RETURNING id`,

  quitarBeca:
    `UPDATE inscripciones SET con_beca = FALSE WHERE id = $1 AND con_beca RETURNING id`,
  liberarBecaDeGrupos:
    `UPDATE grupos SET becas_ocupadas = becas_ocupadas - 1
      WHERE id IN (SELECT grupo_id FROM inscripcion_materias WHERE inscripcion_id = $1) AND becas_ocupadas > 0`,

  // Para el panel del admin: inscripciones del periodo mas reciente
  inscripcionesDelPeriodo:
    `SELECT i.id, i.usuario_id AS "usuarioId", i.folio, i.con_beca AS "conBeca", i.estado, i.fecha,
            u.correo, u.rol, p.nombre AS periodo, p.fecha_cierre AS "fechaCierre",
            COALESCE(a.nombre_completo, e.nombre_completo) AS nombre, a.boleta
       FROM inscripciones i
       JOIN periodos_inscripcion p ON p.id = i.periodo_id
       JOIN usuarios u ON u.id = i.usuario_id
       LEFT JOIN perfiles_alumno a ON a.usuario_id = u.id
       LEFT JOIN perfiles_externo e ON e.usuario_id = u.id
      WHERE i.periodo_id = (SELECT i2.periodo_id FROM inscripciones i2
                             JOIN periodos_inscripcion p2 ON p2.id = i2.periodo_id
                            ORDER BY p2.fecha_apertura DESC LIMIT 1)
      ORDER BY nombre`,
  gruposDeInscripciones:
    `SELECT im.inscripcion_id AS "inscripcionId", g.id AS "grupoId", g.curso, g.nivel, g.nombre_grupo AS "nombreGrupo",
            g.modalidad, to_char(g.hora_inicio, 'HH24:MI') AS "horaInicio", to_char(g.hora_fin, 'HH24:MI') AS "horaFin"
       FROM inscripcion_materias im JOIN grupos g ON g.id = im.grupo_id
      WHERE im.inscripcion_id = ANY($1::int[]) ORDER BY g.curso, g.nivel`,
  documentosDeUsuarios:
    `SELECT DISTINCT ON (d.usuario_id, d.tipo) d.id, d.usuario_id AS "usuarioId", d.tipo, d.estado, d.observaciones
       FROM documentos d
       JOIN inscripciones i ON i.usuario_id = d.usuario_id AND i.id = ANY($1::int[]) AND d.subido_en >= i.fecha
      ORDER BY d.usuario_id, d.tipo, d.subido_en DESC, d.id DESC`,

  vencidas:
    `SELECT i.id, i.usuario_id AS "usuarioId", i.con_beca AS "conBeca", i.fecha, u.rol
       FROM inscripciones i JOIN periodos_inscripcion p ON p.id = i.periodo_id JOIN usuarios u ON u.id = i.usuario_id
      WHERE i.estado = 'confirmada' AND p.fecha_cierre + make_interval(days => $1::int) < NOW()`,
  marcarInscrita:
    `UPDATE inscripciones SET estado = 'inscrita' WHERE id = $1 AND estado = 'confirmada' RETURNING id`,
  gruposIds:
    `SELECT grupo_id AS id FROM inscripcion_materias WHERE inscripcion_id = $1`,
  cancelarInscripcion:
    `UPDATE inscripciones SET estado = 'cancelada' WHERE id = $1 AND estado = 'confirmada' RETURNING id, con_beca AS "conBeca"`,
  liberarLugar:
    `UPDATE grupos SET cupo_ocupado = cupo_ocupado - 1,
                       becas_ocupadas = becas_ocupadas - CASE WHEN $2::boolean THEN 1 ELSE 0 END
      WHERE id = ANY($1::int[]) AND cupo_ocupado > 0`,

  cerrarPeriodoAhora:
    `UPDATE periodos_inscripcion SET fecha_cierre = NOW(), modificado_por = $2
      WHERE id = $1 AND fecha_apertura <= NOW() AND fecha_cierre > NOW() RETURNING id`
};

function crearDocumentoRepository(pool) {
  return {
    SQL,
    async inscripcionActual(usuarioId) { return (await pool.query(SQL.inscripcionActual, [usuarioId])).rows[0] || null; },
    async ultimosDocumentos(usuarioId, desde) { return (await pool.query(SQL.ultimosDocumentos, [usuarioId, desde])).rows; },
    async crearDocumento(usuarioId, tipo, ruta) { return (await pool.query(SQL.crearDocumento, [usuarioId, tipo, ruta])).rows[0].id; },
    async obtenerDocumento(id) { return (await pool.query(SQL.obtenerDocumento, [id])).rows[0] || null; },
    async inscripcionesDelPeriodo() { return (await pool.query(SQL.inscripcionesDelPeriodo)).rows; },
    async gruposDeInscripciones(ids) { return ids.length ? (await pool.query(SQL.gruposDeInscripciones, [ids])).rows : []; },
    async documentosDeUsuarios(inscripcionIds) { return inscripcionIds.length ? (await pool.query(SQL.documentosDeUsuarios, [inscripcionIds])).rows : []; },
    async marcarInscrita(id) { return (await pool.query(SQL.marcarInscrita, [id])).rows.length > 0; },
    async vencidas(dias) { return (await pool.query(SQL.vencidas, [dias])).rows; },
    async cerrarPeriodoAhora(id, adminId) { return (await pool.query(SQL.cerrarPeriodoAhora, [id, adminId])).rows.length > 0; },

    // Aprobar o rechazar un documento. Si se rechaza el kardex, la persona pierde la beca (y su lugar de beca).
    async revisar({ documento, estado, observaciones, adminId, inscripcion }) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const r = await c.query(SQL.revisar, [documento.id, estado, observaciones || null, adminId]);
        if (!r.rows.length) { await c.query('ROLLBACK'); return false; }
        if (estado === 'rechazado' && documento.tipo === 'constancia_beca' && inscripcion && inscripcion.conBeca) {
          await c.query(SQL.quitarBeca, [inscripcion.id]);
          await c.query(SQL.liberarBecaDeGrupos, [inscripcion.id]);
        }
        await c.query('COMMIT');
        return true;
      } catch (err) { await c.query('ROLLBACK').catch(() => {}); throw err; } finally { c.release(); }
    },

    // Cancela una preinscripcion y devuelve los lugares a sus grupos
    async liberar(inscripcionId) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const r = await c.query(SQL.cancelarInscripcion, [inscripcionId]);
        if (!r.rows.length) { await c.query('ROLLBACK'); return false; }
        const ids = (await c.query(SQL.gruposIds, [inscripcionId])).rows.map((x) => x.id);
        if (ids.length) await c.query(SQL.liberarLugar, [ids, r.rows[0].conBeca]);
        await c.query('COMMIT');
        return true;
      } catch (err) { await c.query('ROLLBACK').catch(() => {}); throw err; } finally { c.release(); }
    }
  };
}
module.exports = crearDocumentoRepository;
