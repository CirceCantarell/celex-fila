const { ErrorApp } = require('../errores');
const { validarPeriodo, validarAjuste } = require('../validaciones/periodos');

function crearPeriodoController(service) {
  const fallo = (res, err) => {
    if (err instanceof ErrorApp) return res.status(err.status).json({ error: err.mensaje });
    console.error(err); return res.status(500).json({ error: 'Error en el servidor.' });
  };
  return {
    async listar(req, res) { try { res.json({ periodos: await service.listar() }); } catch (e) { fallo(res, e); } },
    async ajustar(req, res) {
      const v = validarAjuste(req.body);
      if (!v.ok) return res.status(400).json({ errores: v.errores });
      try { res.json(await service.ajustar(req.params.id, v.datos, req.usuario.id)); } catch (e) { fallo(res, e); }
    },
    async crear(req, res) {
      const v = validarPeriodo(req.body);
      if (!v.ok) return res.status(400).json({ errores: v.errores });
      try { res.status(201).json(await service.crear(v.datos, req.usuario.id)); } catch (e) { fallo(res, e); }
    }
  };
}
module.exports = crearPeriodoController;
