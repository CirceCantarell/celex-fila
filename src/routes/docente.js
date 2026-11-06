const express = require('express');
const pool = require('../db');
const crearGrupoRepository = require('../repositories/grupoRepository');
const crearGrupoService = require('../services/grupoService');
const crearGrupoController = require('../controllers/grupoController');
const { requiereLogin, requiereRol } = require('../middleware/auth');

const c = crearGrupoController(crearGrupoService({ repo: crearGrupoRepository(pool) }));
const router = express.Router();
router.use(requiereLogin, requiereRol('docente'));
router.get('/grupos', c.misGrupos);
router.get('/grupos/:id/alumnos', c.alumnos);
router.put('/grupos/:id/calificaciones', c.calificar);
module.exports = router;
