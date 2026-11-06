const express = require('express');
const { alumno, config } = require('./documentoRutas');
const { requiereLogin, requiereRol } = require('../middleware/auth');

const router = express.Router();
router.use(requiereLogin);

// Cualquier persona con sesion puede pedir un archivo; el servicio revisa que sea suyo (o que sea admin)
router.get('/:id/archivo', alumno.archivo);

router.use(requiereRol('alumno', 'externo'));
router.get('/mio', alumno.mio);
router.get('/hoja', alumno.hoja);
router.get('/qr.svg', alumno.qr);
router.put('/:tipo', express.raw({ type: () => true, limit: config.MAX_BYTES + 1024 }), alumno.subir);

// Errores de cuerpo (archivo demasiado grande)
router.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') return res.status(413).json({ error: `El archivo pesa más de ${Math.round(config.MAX_BYTES / 1048576)} MB.` });
  next(err);
});
module.exports = router;
