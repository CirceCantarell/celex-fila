require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const pool = require('./src/db');

const app = express();
app.use(helmet());
app.use(express.json());
app.use(express.static('public'));

app.get('/api/salud', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT NOW() AS hora');
    res.json({ ok: true, hora_bd: rows[0].hora });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.listen(process.env.PORT || 3000, () => {
  console.log('Servidor en http://localhost:' + (process.env.PORT || 3000));
});