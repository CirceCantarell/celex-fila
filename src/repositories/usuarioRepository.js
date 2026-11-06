// Acceso a datos de usuarios y perfiles. Solo contiene consultas SQL.
// Se recibe el pool para poder probar el repositorio sin importar pg aqui.
const { ErrorApp } = require('../errores');

const SQL = {
  buscarPorCorreo:
    `SELECT id, correo, password_hash, rol, activo, intentos_fallidos, bloqueado_hasta
       FROM usuarios WHERE correo = $1`,

  // Cada alta es UNA sola sentencia: usuario y perfil se guardan juntos o no se guarda nada.
  crearAlumno:
    `WITH nuevo AS (INSERT INTO usuarios (correo, password_hash, rol) VALUES ($1, $2, 'alumno') RETURNING id)
     INSERT INTO perfiles_alumno (usuario_id, boleta, nombre_completo, carrera)
     SELECT id, $3, $4, $5 FROM nuevo RETURNING usuario_id AS id`,
  crearDocente:
    `WITH nuevo AS (INSERT INTO usuarios (correo, password_hash, rol) VALUES ($1, $2, 'docente') RETURNING id)
     INSERT INTO perfiles_docente (usuario_id, numero_empleado, nombre_completo)
     SELECT id, $3, $4 FROM nuevo RETURNING usuario_id AS id`,
  crearExterno:
    `WITH nuevo AS (INSERT INTO usuarios (correo, password_hash, rol) VALUES ($1, $2, 'externo') RETURNING id)
     INSERT INTO perfiles_externo (usuario_id, nombre_completo, telefono, ocupacion)
     SELECT id, $3, $4, $5 FROM nuevo RETURNING usuario_id AS id`,

  registrarIntentoFallido:
    `UPDATE usuarios
        SET intentos_fallidos = intentos_fallidos + 1,
            bloqueado_hasta = CASE WHEN intentos_fallidos + 1 >= $2::int
                                   THEN NOW() + make_interval(mins => $3::int)
                                   ELSE bloqueado_hasta END
      WHERE id = $1
  RETURNING intentos_fallidos, bloqueado_hasta`,
  reiniciarIntentos:
    `UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = $1`,

  obtenerPerfil:
    `SELECT u.id, u.correo, u.rol,
            COALESCE(a.nombre_completo, d.nombre_completo, e.nombre_completo) AS nombre_completo,
            a.boleta, a.carrera, d.numero_empleado, e.telefono, e.ocupacion
       FROM usuarios u
       LEFT JOIN perfiles_alumno  a ON a.usuario_id = u.id
       LEFT JOIN perfiles_docente d ON d.usuario_id = u.id
       LEFT JOIN perfiles_externo e ON e.usuario_id = u.id
      WHERE u.id = $1`
};

const MENSAJE_DUPLICADO = {
  correo: 'Ese correo ya está registrado.',
  boleta: 'Esa boleta ya está registrada.',
  numero_empleado: 'Ese número de empleado ya está registrado.'
};

function crearUsuarioRepository(pool) {
  return {
    SQL,

    async buscarPorCorreo(correo) {
      const r = await pool.query(SQL.buscarPorCorreo, [correo]);
      return r.rows[0] || null;
    },

    async crearConPerfil(d) {
      let sql, params;
      if (d.perfil === 'alumno') {
        sql = SQL.crearAlumno;  params = [d.correo, d.passwordHash, d.boleta, d.nombreCompleto, d.carrera];
      } else if (d.perfil === 'docente') {
        sql = SQL.crearDocente; params = [d.correo, d.passwordHash, d.numeroEmpleado, d.nombreCompleto];
      } else {
        sql = SQL.crearExterno; params = [d.correo, d.passwordHash, d.nombreCompleto, d.telefono, d.ocupacion];
      }
      try {
        const r = await pool.query(sql, params);
        return r.rows[0].id;
      } catch (err) {
        if (err.code === '23505') {                       // valor repetido
          const columna = ((err.detail || '').match(/Key \((.+?)\)=/) || [])[1];
          throw new ErrorApp(409, MENSAJE_DUPLICADO[columna] || 'Ese dato ya está registrado.');
        }
        throw err;
      }
    },

    async registrarIntentoFallido(id, maxIntentos, minutosBloqueo) {
      const r = await pool.query(SQL.registrarIntentoFallido, [id, maxIntentos, minutosBloqueo]);
      return r.rows[0];
    },

    async reiniciarIntentos(id) {
      await pool.query(SQL.reiniciarIntentos, [id]);
    },

    async obtenerPerfil(id) {
      const r = await pool.query(SQL.obtenerPerfil, [id]);
      return r.rows[0] || null;
    }
  };
}

module.exports = crearUsuarioRepository;
