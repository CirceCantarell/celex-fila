const express = require('express');
const pool = require('../db');
const config = require('../config/fila');
const crearFilaRepository = require('../repositories/filaRepository');
const crearFilaService = require('../services/filaService');
const crearFilaController = require('../controllers/filaController');
const { requiereLogin, requiereRol } = require('../middleware/auth');

const c = crearFilaController(crearFilaService({ repo: crearFilaRepository(pool), config }));
const router = express.Router();
router.use(requiereLogin, requiereRol('alumno', 'externo'));
router.get('/mi-turno', c.miTurno);
router.post('/tomar-turno', c.tomarTurno);
router.post('/cancelar', c.cancelar);
module.exports = router;
