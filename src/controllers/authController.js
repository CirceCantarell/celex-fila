// Recibe la peticion, valida los datos, llama al servicio y responde.
const { ErrorApp } = require('../errores');
const { validarRegistro, validarLogin } = require('../validaciones/auth');
const CARRERAS = require('../config/carreras');

function opcionesCookie(recordar) {
  return {
    httpOnly: true,                       // el JavaScript del navegador no puede leerla
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: recordar ? 30 * 24 * 3600 * 1000 : 8 * 3600 * 1000
  };
}

function responderError(res, err) {
  if (err instanceof ErrorApp) return res.status(err.status).json({ error: err.mensaje });
  console.error(err);
  return res.status(500).json({ error: 'Error en el servidor.' });
}

function crearAuthController(service) {
  return {
    async registro(req, res) {
      const v = validarRegistro(req.body);
      if (!v.ok) return res.status(400).json({ errores: v.errores });
      try {
        await service.registrar(v.datos);
        res.status(201).json({ mensaje: 'Cuenta creada. Ya puedes iniciar sesión.' });
      } catch (err) { responderError(res, err); }
    },

    async login(req, res) {
      const v = validarLogin(req.body);
      if (!v.ok) return res.status(400).json({ errores: v.errores });
      try {
        const r = await service.iniciarSesion(v.datos);
        res.cookie('token', r.token, opcionesCookie(r.recordar));
        res.json({ destino: r.destino, usuario: r.usuario });
      } catch (err) { responderError(res, err); }
    },

    async yo(req, res) {
      try { res.json(await service.obtenerPerfil(req.usuario.id)); }
      catch (err) { responderError(res, err); }
    },

    logout(req, res) {
      res.clearCookie('token');
      res.json({ mensaje: 'Sesión cerrada.' });
    },

    carreras(req, res) { res.json({ carreras: CARRERAS }); },

    config(req, res) { res.json({ demo: process.env.MODO_DEMO === 'true' }); }
  };
}

module.exports = crearAuthController;
