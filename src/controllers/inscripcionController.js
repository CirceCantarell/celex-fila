const { z } = require('zod');
const { ErrorApp } = require('../errores');

const esquema = z.object({
  grupoIds: z.array(z.coerce.number().int().positive(), { message: 'Elige al menos un grupo.' })
    .min(1, 'Elige al menos un grupo.').max(4, 'Elegiste demasiados grupos.')
    .refine((a) => new Set(a).size === a.length, 'Hay un grupo repetido.'),
  conBeca: z.boolean().optional()
});

function crearInscripcionController(service) {
  const fallo = (res, err) => {
    if (err instanceof ErrorApp) return res.status(err.status).json({ error: err.mensaje });
    console.error(err); return res.status(500).json({ error: 'Error en el servidor.' });
  };
  return {
    async oferta(req, res) { try { res.json(await service.oferta(req.usuario.id, req.usuario.rol)); } catch (e) { fallo(res, e); } },
    async inscribir(req, res) {
      const r = esquema.safeParse(req.body || {});
      if (!r.success) return res.status(400).json({ errores: [...new Set(r.error.issues.map((i) => i.message))] });
      try { res.status(201).json(await service.inscribir(req.usuario.id, { ...r.data, rol: req.usuario.rol })); } catch (e) { fallo(res, e); }
    }
  };
}
module.exports = crearInscripcionController;
