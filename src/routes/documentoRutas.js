// Arma el servicio de documentos una sola vez y lo comparten las rutas del alumno y del admin.
const pool = require('../db');
const config = require('../config/documentos');
const { elegirAlmacenamiento } = require('../services/almacenamiento');
const crearDocumentoRepository = require('../repositories/documentoRepository');
const crearAlumnoRepository = require('../repositories/alumnoRepository');
const crearUsuarioRepository = require('../repositories/usuarioRepository');
const crearDocumentoService = require('../services/documentoService');
const crearDocumentoController = require('../controllers/documentoController');

let qr = null;
try { qr = require('qrcode'); } catch (e) { /* sin el paquete "qrcode" la hoja solo muestra el folio */ }

const service = crearDocumentoService({
  repo: crearDocumentoRepository(pool), almacenamiento: elegirAlmacenamiento(),
  alumnoRepo: crearAlumnoRepository(pool), usuarioRepo: crearUsuarioRepository(pool), config
});

module.exports = { service, admin: crearDocumentoController(service, { qr }), alumno: crearDocumentoController(service, { qr }), config };
