const { z } = require('zod');
const { ErrorApp } = require('../errores');

const esquema = z.object({ correo: z.string({ message: 'Escribe el correo del alumno.' }).trim().toLowerCase().email('Escribe un correo válido.') });

function crearBecaController(service) {
  const fallo = (res, err) => {
    if (err instanceof ErrorApp) return res.status(err.status).json({ error: err.mensaje });
    console.error(err); return res.status(500).json({ error: 'Error en el servidor.' });
  };
  const conCorreo = (accion) => async (req, res) => {
    const r = esquema.safeParse(req.body || {});
    if (!r.success) return res.status(400).json({ errores: [...new Set(r.error.issues.map((i) => i.message))] });
    try { res.json(await accion(r.data.correo, req.usuario.id) || { mensaje: 'Listo.' }); } catch (e) { fallo(res, e); }
  };
  return {
    async listar(req, res) { try { res.json({ becas: await service.listar() }); } catch (e) { fallo(res, e); } },
    aprobar: conCorreo((c, a) => service.aprobar(c, a)),
    quitar: conCorreo((c, a) => service.quitar(c, a))
  };
}
module.exports = crearBecaController;
