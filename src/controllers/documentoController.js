const { z } = require('zod');
const { ErrorApp } = require('../errores');
const { validarId } = require('../validaciones/grupos');

const TIPOS = ['identificacion', 'ficha_inscripcion', 'comprobante_pago', 'constancia_beca'];
const revision = z.object({
  estado: z.enum(['aprobado', 'rechazado'], { message: 'Elige aprobar o rechazar.' }),
  observaciones: z.string().max(500, 'El comentario es demasiado largo.').optional()
});

function crearDocumentoController(service, { qr } = {}) {
  const fallo = (res, err) => {
    if (err instanceof ErrorApp) return res.status(err.status).json({ error: err.mensaje });
    console.error(err); return res.status(500).json({ error: 'Error en el servidor.' });
  };
  const idDe = (req, res) => { const id = validarId(req.params.id); if (!id) res.status(400).json({ error: 'Documento no válido.' }); return id; };
  return {
    async mio(req, res) { try { res.json(await service.estado(req.usuario.id)); } catch (e) { fallo(res, e); } },
    async hoja(req, res) { try { res.json(await service.hoja(req.usuario.id)); } catch (e) { fallo(res, e); } },
    async subir(req, res) {
      if (!TIPOS.includes(req.params.tipo)) return res.status(400).json({ error: 'Documento no válido.' });
      try { res.status(201).json(await service.subir(req.usuario.id, req.params.tipo, Buffer.isBuffer(req.body) ? req.body : null)); }
      catch (e) { fallo(res, e); }
    },
    async archivo(req, res) {
      const id = idDe(req, res); if (!id) return;
      try {
        const a = await service.archivo(id, req.usuario);
        res.set({ 'Content-Type': a.mime, 'Content-Disposition': 'inline', 'Cache-Control': 'private, no-store' }).send(a.buffer);
      } catch (e) { fallo(res, e); }
    },
    async qr(req, res) {
      try {
        const h = await service.hoja(req.usuario.id);
        if (!qr) return res.status(404).end();
        res.type('image/svg+xml').send(await qr.toString(h.codigoQr, { type: 'svg', margin: 1 }));
      } catch (e) { fallo(res, e); }
    },
    // ---- administrador ----
    async panel(req, res) { try { res.json({ inscripciones: await service.panel() }); } catch (e) { fallo(res, e); } },
    async revisar(req, res) {
      const id = idDe(req, res); if (!id) return;
      const r = revision.safeParse(req.body || {});
      if (!r.success) return res.status(400).json({ errores: [...new Set(r.error.issues.map((i) => i.message))] });
      try { res.json(await service.revisar(id, r.data, req.usuario.id)); } catch (e) { fallo(res, e); }
    },
    async liberarVencidas(req, res) { try { res.json(await service.liberarVencidas()); } catch (e) { fallo(res, e); } },
    async cerrarPeriodo(req, res) {
      const id = idDe(req, res); if (!id) return;
      try { await service.cerrarPeriodoAhora(id, req.usuario.id); res.json({ mensaje: 'La preinscripción se cerró.' }); } catch (e) { fallo(res, e); }
    }
  };
}
module.exports = crearDocumentoController;
