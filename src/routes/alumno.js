const express = require('express');
const pool = require('../db');
const crearAlumnoRepository = require('../repositories/alumnoRepository');
const { nombreNivel } = require('../config/cursos');
const { situacionActual } = require('../services/situacion');
const { requiereLogin, requiereRol } = require('../middleware/auth');

const repo = crearAlumnoRepository(pool);

const router = express.Router();
router.use(requiereLogin, requiereRol('alumno', 'externo'));

router.get('/inscripcion', async (req, res) => {
  try { const i = await repo.miInscripcion(req.usuario.id);
    if (i) i.grupos = i.grupos.map((g) => ({ ...g, nivelNombre: nombreNivel(g.curso, g.nivel) }));
    res.json({ inscripcion: i }); }
  catch (e) { console.error(e); res.status(500).json({ error: 'Error en el servidor.' }); }
});
router.get('/historial', async (req, res) => {
  try {
    const historial = await repo.historial(req.usuario.id);
    res.json({ historial, situacion: situacionActual(historial) }); }
  catch (e) { console.error(e); res.status(500).json({ error: 'Error en el servidor.' }); }
});
module.exports = router;
