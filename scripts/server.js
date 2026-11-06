require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const pool = require('./src/db');

const app = express();
   app.set('trust proxy', 1);

app.use(helmet());
app.use(express.json());
app.use(cookieParser());
app.use(express.static('public'));

app.get('/', (req, res) => res.redirect('/login.html'));

app.get('/api/salud', async (req, res) => {
  try {
    const r = await pool.query('SELECT NOW()');
    res.json({ ok: true, hora: r.rows[0].now });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false });
  }
});

// Limite de intentos por IP solo en registro e inicio de sesion
const limitador = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50, limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Intenta de nuevo en unos minutos.' }
});
app.use('/api/auth/login', limitador);
app.use('/api/auth/registro', limitador);

app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/catalogos', require('./src/routes/catalogos'));
app.use('/api/admin', require('./src/routes/admin'));
app.use('/api/docente', require('./src/routes/docente'));
app.use('/api/alumno', require('./src/routes/alumno'));
app.use('/api/fila', require('./src/routes/fila'));
app.use('/api/inscripcion', require('./src/routes/inscripcion'));
app.use('/api/documentos', require('./src/routes/documentos'));

// Cada 5 minutos se liberan los lugares de quien no entrego sus documentos a tiempo
const { service: servicioDocumentos } = require('./src/routes/documentoRutas');
setInterval(() => servicioDocumentos.liberarVencidas().catch((e) => console.error('liberarVencidas:', e.message)), 5 * 60 * 1000);

const PUERTO = process.env.PORT || 3000;
app.listen(PUERTO, () => console.log(`Servidor listo en http://localhost:${PUERTO}`));
