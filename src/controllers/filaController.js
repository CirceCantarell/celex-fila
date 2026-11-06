const { ErrorApp } = require('../errores');

function crearFilaController(service) {
  const responder = (fn) => async (req, res) => {
    try { res.json(await fn(req.usuario.id)); }
    catch (err) {
      if (err instanceof ErrorApp) return res.status(err.status).json({ error: err.mensaje });
      console.error(err);
      res.status(500).json({ error: 'Error en el servidor.' });
    }
  };
  return {
    miTurno: responder((id) => service.miTurno(id)),
    tomarTurno: responder((id) => service.tomarTurno(id)),
    cancelar: responder((id) => service.cancelar(id))
  };
}
module.exports = crearFilaController;
