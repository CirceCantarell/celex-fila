const express = require('express');
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const pool = require('../db');
const { requiereLogin } = require('../middleware/auth');

const router = express.Router();

const base = {
  correo: z.string().email().max(120),
  password: z.string().min(8, 'Mínimo 8 caracteres').max(100),
  nombre: z.string().min(1).max(80),
  apellidos: z.string().min(1).max(80),
  telefono: z.string().max(15).optional().or(z.literal(''))
};

const esquemaAlumno = z.object({
  ...base,
  perfil: z.literal('alumno'),
  boleta: z.string().regex(/^\d{10}$/, 'La boleta debe tener 10 dígitos'),
  carrera: z.string().max(80).optional().or(z.literal(''))
});

const esquemaExterno = z.object({
  ...base,
  perfil: z.literal('externo'),
  procedencia: z.string().max(120).optional().or(z.literal(''))
});

const esquemaRegistro = z.discriminatedUnion('perfil', [esquemaAlumno, esquemaExterno]);

router.post('/registro', async (req, res) => {
  const r = esquemaRegistro.safeParse(req.body);
  if (!r.success) {
    const faltan = r.error.issues.map(i => `${i.path.join('.')}: ${i.message}`);
    return res.status(400).json({ error: 'Datos incompletos o incorrectos', detalle: faltan });
  }
  const d = r.data;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const hash = await argon2.hash(d.password);
    const u = await client.query(
      'INSERT INTO usuarios (correo, password_hash, rol) VALUES ($1,$2,$3) RETURNING id',
      [d.correo.toLowerCase(), hash, d.perfil]
    );
    const id = u.rows[0].id;
    if (d.perfil === 'alumno') {
      await client.query(
        'INSERT INTO perfiles_alumno (usuario_id, boleta, nombre, apellidos, carrera, telefono) VALUES ($1,$2,$3,$4,$5,$6)',
        [id, d.boleta, d.nombre, d.apellidos, d.carrera || null, d.telefono || null]
      );
    } else {
      await client.query(
        'INSERT INTO perfiles_externo (usuario_id, nombre, apellidos, telefono, procedencia) VALUES ($1,$2,$3,$4,$5)',
        [id, d.nombre, d.apellidos, d.telefono || null, d.procedencia || null]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ mensaje: 'Cuenta creada' });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({ error: 'El correo o la boleta ya están registrados' });
    }
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  } finally {
    client.release();
  }
});

router.post('/login', async (req, res) => {
  const { correo, password, recordar } = req.body;
  if (!correo || !password) {
    return res.status(400).json({ error: 'Completa correo y contraseña' });
  }
  try {
    const { rows } = await pool.query(
      'SELECT id, correo, password_hash, rol FROM usuarios WHERE correo = $1',
      [String(correo).toLowerCase()]
    );
    const u = rows[0];
    if (!u || !(await argon2.verify(u.password_hash, password))) {
      return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
    }
    const token = jwt.sign({ id: u.id, rol: u.rol }, process.env.JWT_SECRET, {
      expiresIn: recordar ? '30d' : '8h'
    });
    res.cookie('token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      ...(recordar ? { maxAge: 30 * 24 * 60 * 60 * 1000 } : {})
    });
    res.json({ rol: u.rol });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.get('/yo', requiereLogin, async (req, res) => {
  const { rows } = await pool.query('SELECT id, correo, rol FROM usuarios WHERE id = $1', [req.usuario.id]);
  if (!rows.length) return res.status(401).json({ error: 'Usuario no existe' });
  res.json(rows[0]);
});

router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ mensaje: 'Sesión cerrada' });
});

module.exports = router;