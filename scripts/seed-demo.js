// Datos de PRUEBA para ver el sistema funcionando. NO usar en produccion.
// Uso:  node scripts/seed-demo.js
// Crea: admin, 2 docentes, 3 alumnos, 1 externo, 1 periodo, 2 grupos e inscripciones.
// Se puede correr varias veces (no duplica nada).
require('dotenv').config();
const pool = require('../src/db');
const hasher = require('../src/services/hasher');

async function usuario(correo, password, rol) {
  const r = await pool.query(
    `INSERT INTO usuarios (correo, password_hash, rol) VALUES ($1, $2, $3)
     ON CONFLICT (correo) DO UPDATE SET password_hash = EXCLUDED.password_hash, rol = EXCLUDED.rol,
       activo = TRUE, intentos_fallidos = 0, bloqueado_hasta = NULL
     RETURNING id`,
    [correo, await hasher.hash(password), rol]);
  return r.rows[0].id;
}

async function main() {
  const admin = await usuario('admin@demo.mx', 'Admin1234', 'administrador');
  const d1 = await usuario('docente@demo.mx', 'Demo1234', 'docente');
  const d2 = await usuario('docente2@demo.mx', 'Demo1234', 'docente');
  const a1 = await usuario('alumno@demo.mx', 'Demo1234', 'alumno');
  const a2 = await usuario('alumno2@demo.mx', 'Demo1234', 'alumno');
  const a3 = await usuario('alumno3@demo.mx', 'Demo1234', 'alumno');
  const a4 = await usuario('alumno4@demo.mx', 'Demo1234', 'alumno');
  const a5 = await usuario('alumno5@demo.mx', 'Demo1234', 'alumno');
  const e1 = await usuario('externo@demo.mx', 'Demo1234', 'externo');

  await pool.query(`INSERT INTO perfiles_docente (usuario_id, numero_empleado, nombre_completo) VALUES
    ($1,'DEMO001','LOPEZ RUIZ MARIA'),($2,'DEMO002','PEREZ DIAZ JUAN') ON CONFLICT DO NOTHING`, [d1, d2]);
  await pool.query(`INSERT INTO perfiles_alumno (usuario_id, boleta, nombre_completo, carrera) VALUES
    ($1,'2099000001','HERNANDEZ CRUZ ANA','Computación'),
    ($2,'2099000002','GOMEZ LUNA BRAYAN','Computación'),
    ($3,'2099000003','RAMIREZ SOTO DIANA','Computación'),
    ($4,'2099000004','TORRES VEGA LUIS','Computación'),
    ($5,'2099000005','CASTILLO ROJAS PAOLA','Computación') ON CONFLICT DO NOTHING`, [a1, a2, a3, a4, a5]);
  await pool.query(`INSERT INTO perfiles_externo (usuario_id, nombre_completo, telefono, ocupacion) VALUES
    ($1,'MARTINEZ DIAZ ROSA','5511223344','Contadora') ON CONFLICT DO NOTHING`, [e1]);

  // el periodo demo siempre se reabre (por si lo cerraste con "Cerrar ahora" en una prueba anterior)
  await pool.query(`UPDATE periodos_inscripcion SET fecha_apertura = NOW() - interval '1 day', fecha_cierre = NOW() + interval '30 days' WHERE nombre = '2026-DEMO'`);
  const p = await pool.query(`SELECT id FROM periodos_inscripcion WHERE nombre = '2026-DEMO'`);
  const periodo = p.rows[0] ? p.rows[0].id : (await pool.query(
    `INSERT INTO periodos_inscripcion (nombre, fecha_apertura, fecha_cierre, modificado_por)
     VALUES ('2026-DEMO', NOW() - interval '1 day', NOW() + interval '30 days', $1) RETURNING id`, [admin])).rows[0].id;

  // El nivel es el numero consecutivo del idioma: Ingles 2 = Basico 1, Ingles 3 = Basico 2, Frances 1 = Basico 1...
  const grupo = async (curso, nivel, letra, modalidad, ini, fin, docId, docNombre, cupo) => (await pool.query(
    `INSERT INTO grupos (curso, nivel, nombre_grupo, docente, docente_id, modalidad, hora_inicio, hora_fin, fecha_inicio, cupo_total, cupo_becas)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_DATE + 7, $9::int, LEAST(2, $9::int))
     ON CONFLICT (curso, nivel, nombre_grupo, modalidad) DO UPDATE
       SET docente_id = EXCLUDED.docente_id, docente = EXCLUDED.docente, activo = TRUE,
           fecha_inicio = GREATEST(grupos.fecha_inicio, CURRENT_DATE + 1)
     RETURNING id`,
    [curso, nivel, letra, docNombre, docId, modalidad, ini, fin, cupo])).rows[0].id;
  const g1 = await grupo('Inglés', 3, 'A', 'intensivo', '07:00', '09:00', d1, 'LOPEZ RUIZ MARIA', 20);
  const g2 = await grupo('Inglés', 3, 'B', 'sabatino', '11:00', '16:00', d2, 'PEREZ DIAZ JUAN', 20);
  const g3 = await grupo('Francés', 1, 'A', 'intensivo', '09:00', '11:00', d1, 'LOPEZ RUIZ MARIA', 5);
  const g4 = await grupo('Alemán', 1, 'A', 'sabatino', '11:00', '16:00', d2, 'PEREZ DIAZ JUAN', 20);   // se traslapa con 3B
  const g5 = await grupo('Inglés', 2, 'A', 'intensivo', '16:00', '18:00', d2, 'PEREZ DIAZ JUAN', 20);
  const todos = [g1, g2, g3, g4, g5];

  // Reinicia la fila y las inscripciones de quienes se usan para probar la fila (a3, a4, a5)
  await pool.query(`DELETE FROM turnos WHERE usuario_id IN ($1,$2,$3,$4,$5,$6,$7)`, [a1, a2, a3, a4, a5, e1, d1]);
  await pool.query(`DELETE FROM inscripciones WHERE usuario_id IN ($1,$2,$3)`, [a3, a4, a5]);
  await pool.query(`DELETE FROM historial_academico WHERE usuario_id IN ($1,$2,$3,$4,$5,$6)`, [a1, a2, a3, a4, a5, e1]);
  // Historial de partida (para probar que se pide haber aprobado el nivel anterior):
  //   alumno3 y alumno4: Ingles Introductorio y Basico 1 aprobados  -> pueden cursar Ingles Basico 2
  //   alumno5: solo Ingles Introductorio aprobado                   -> puede cursar Basico 1, pero no Basico 2
  const hist = (u, nivel, cal) => pool.query(
    `INSERT INTO historial_academico (usuario_id, nivel, periodo, calificacion) VALUES ($1, $2, '2026-A', $3)
     ON CONFLICT (usuario_id, nivel, periodo) DO UPDATE SET calificacion = EXCLUDED.calificacion`, [u, nivel, cal]);
  await hist(a3, 'Inglés Introductorio', 92); await hist(a3, 'Inglés Básico 1', 88);
  await hist(a4, 'Inglés Introductorio', 90); await hist(a4, 'Inglés Básico 1', 85);
  await hist(a5, 'Inglés Introductorio', 81);

  // empezar limpio: sin documentos de corridas anteriores (los usuarios demo)
  await pool.query(`DELETE FROM documentos WHERE usuario_id IN (SELECT id FROM usuarios WHERE correo LIKE '%@demo.mx')`);

  // Estados de partida de las cuentas de prueba:
  //   alumno  (a1)  preinscrito, sin documentos      externo (e1)  preinscrito, sin documentos
  //   alumno2 (a2)  INSCRITO                         alumno4 (a4)  INSCRITO CON BECA
  //   alumno3, alumno5  sin preinscribir (alumno5 no ha aprobado el nivel previo de Inglés Básico 2)
  let n = 0;
  const personas = [[a1, g1, false, 'confirmada'], [a2, g1, false, 'inscrita'], [e1, g2, false, 'confirmada'], [a4, g1, true, 'inscrita']];
  for (const [uid, gid, beca, estado] of personas) {
    n += 1;
    const ins = await pool.query(
      `INSERT INTO inscripciones (usuario_id, periodo_id, folio, codigo_qr, con_beca, estado) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (usuario_id, periodo_id) DO UPDATE SET estado = EXCLUDED.estado, con_beca = EXCLUDED.con_beca RETURNING id`,
      [uid, periodo, 'INS-9000' + String(n).padStart(2, '0'), 'demo-qr-' + uid, beca, estado]);
    await pool.query(`INSERT INTO inscripcion_materias (inscripcion_id, grupo_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [ins.rows[0].id, gid]);
    if (estado === 'inscrita') {   // los inscritos ya tienen sus documentos aprobados
      for (const tipo of ['identificacion', 'ficha_inscripcion', beca ? 'constancia_beca' : 'comprobante_pago']) {
        await pool.query(`INSERT INTO documentos (usuario_id, tipo, archivo_url, estado, revisado_por, revisado_en)
                          VALUES ($1, $2, 'sin-archivo', 'aprobado', $3, NOW())`, [uid, tipo, admin]);
      }
    }
  }
  await pool.query(
    `UPDATE grupos g SET
       cupo_ocupado = (SELECT COUNT(*) FROM inscripcion_materias im WHERE im.grupo_id = g.id),
       becas_ocupadas = (SELECT COUNT(*) FROM inscripcion_materias im JOIN inscripciones i ON i.id = im.inscripcion_id
                          WHERE im.grupo_id = g.id AND i.con_beca)
      WHERE id = ANY($1::int[])`, [todos]);

  console.log('Listo. Cuentas de prueba:');
  console.log('  admin@demo.mx     Admin1234');
  console.log('  docente@demo.mx   Demo1234   (Inglés Básico 2 A intensivo, Francés Básico 1 A)');
  console.log('  docente2@demo.mx  Demo1234   (Inglés Básico 2 B, Alemán Básico 1 A, Inglés Básico 1 A)');
  console.log('  alumno@demo.mx / externo@demo.mx   Demo1234   (preinscritos, sin documentos)');
  console.log('  alumno2@demo.mx   Demo1234   (INSCRITO)      alumno4@demo.mx   Demo1234   (INSCRITO CON BECA)');
  console.log('  alumno3@demo.mx / alumno5@demo.mx   Demo1234   (sin preinscribir: para probar la fila)');
  await pool.end();
}
main().catch((e) => { console.error('Error:', e.message); process.exit(1); });
