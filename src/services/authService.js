// Reglas de negocio de cuentas y sesion. No conoce Express ni la base de datos:
// recibe el repositorio, el cifrador de contrasenas y el generador de tokens.
const { ErrorApp } = require('../errores');
const { MAX_INTENTOS, MINUTOS_BLOQUEO } = require('../config/seguridad');

const MENSAJE_CREDENCIALES = 'Correo o contraseña incorrectos.';

const DESTINOS = { administrador: '/admin.html', docente: '/docente.html' };

function crearAuthService({ repo, hasher, tokens, ahora = () => new Date() }) {
  let hashFalso = null;     // se usa para tardar lo mismo cuando el correo no existe

  function minutosRestantes(hasta) {
    return Math.max(1, Math.ceil((hasta.getTime() - ahora().getTime()) / 60000));
  }

  return {
    async registrar(datos) {
      const passwordHash = await hasher.hash(datos.password);
      const id = await repo.crearConPerfil({ ...datos, passwordHash });
      return { id };
    },

    async iniciarSesion({ correo, password, recordar = false }) {
      const u = await repo.buscarPorCorreo(correo);

      if (!u) {
        hashFalso = hashFalso || await hasher.hash('contrasena-falsa');
        await hasher.verify(hashFalso, password);
        throw new ErrorApp(401, MENSAJE_CREDENCIALES);
      }
      if (!u.activo) throw new ErrorApp(403, 'Tu cuenta está desactivada. Comunícate con el CELEX.');

      let intentos = u.intentos_fallidos;
      if (u.bloqueado_hasta) {
        if (u.bloqueado_hasta > ahora()) {
          throw new ErrorApp(423, `Cuenta bloqueada temporalmente. Intenta de nuevo en ${minutosRestantes(u.bloqueado_hasta)} minuto(s).`);
        }
        await repo.reiniciarIntentos(u.id);              // el bloqueo ya vencio
        intentos = 0;
      }

      const correcta = await hasher.verify(u.password_hash, password);
      if (!correcta) {
        const r = await repo.registrarIntentoFallido(u.id, MAX_INTENTOS, MINUTOS_BLOQUEO);
        if (r && r.bloqueado_hasta && r.bloqueado_hasta > ahora()) {
          throw new ErrorApp(423, `Demasiados intentos. Cuenta bloqueada por ${MINUTOS_BLOQUEO} minutos.`);
        }
        throw new ErrorApp(401, MENSAJE_CREDENCIALES);
      }

      if (intentos > 0) await repo.reiniciarIntentos(u.id);
      const token = tokens.crear({ id: u.id, rol: u.rol }, recordar);
      return {
        token,
        recordar,
        destino: DESTINOS[u.rol] || '/inicio.html',
        usuario: { id: u.id, correo: u.correo, rol: u.rol }
      };
    },

    async obtenerPerfil(id) {
      const p = await repo.obtenerPerfil(id);
      if (!p) throw new ErrorApp(401, 'Sesión no válida.');
      return {
        id: p.id,
        correo: p.correo,
        rol: p.rol,
        nombreCompleto: p.nombre_completo || 'ADMINISTRADOR',
        boleta: p.boleta || undefined,
        carrera: p.carrera || undefined,
        numeroEmpleado: p.numero_empleado || undefined,
        telefono: p.telefono || undefined,
        ocupacion: p.ocupacion || undefined
      };
    }
  };
}

module.exports = crearAuthService;
