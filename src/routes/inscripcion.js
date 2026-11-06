const express = require('express');
const pool = require('../db');
const crearInscripcionRepository = require('../repositories/inscripcionRepository');
const crearInscripcionService = require('../services/inscripcionService');
const crearInscripcionController = require('../controllers/inscripcionController');
const { requiereLogin, requiereRol } = require('../middleware/auth');

const c = crearInscripcionController(crearInscripcionService({ repo: crearInscripcionRepository(pool) }));
const router = express.Router();
router.use(requiereLogin, requiereRol('alumno', 'externo'));
router.get('/oferta', c.oferta);
router.post('/', c.inscribir);
module.exports = router;
