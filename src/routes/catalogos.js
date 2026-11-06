const express = require('express');
const crearAuthController = require('../controllers/authController');

const c = crearAuthController(null);   // estas dos rutas no usan el servicio

const { listaCursos } = require('../config/cursos');

const router = express.Router();
router.get('/carreras', c.carreras);
router.get('/config', c.config);
router.get('/cursos', (req, res) => res.json({ cursos: listaCursos() }));

module.exports = router;
