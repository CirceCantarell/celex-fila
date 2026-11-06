const express = require('express');
const pool = require('../db');
const crearUsuarioRepository = require('../repositories/usuarioRepository');
const crearAuthService = require('../services/authService');
const crearAuthController = require('../controllers/authController');
const hasher = require('../services/hasher');
const tokens = require('../services/tokens');
const { requiereLogin } = require('../middleware/auth');

const service = crearAuthService({ repo: crearUsuarioRepository(pool), hasher, tokens });
const c = crearAuthController(service);

const router = express.Router();
router.post('/registro', c.registro);
router.post('/login', c.login);
router.get('/yo', requiereLogin, c.yo);
router.post('/logout', c.logout);

module.exports = router;
