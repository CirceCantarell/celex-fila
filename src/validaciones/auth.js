const { z } = require('zod');
const CARRERAS = require('../config/carreras');

const mayusculas = (t) => t.trim().replace(/\s+/g, ' ').toLocaleUpperCase('es-MX');

const correo = z.string({ message: 'Escribe un correo válido.' })
  .trim().toLowerCase().email('Escribe un correo válido.').max(150, 'Escribe un correo válido.');
const password = z.string({ message: 'La contraseña necesita al menos 8 caracteres.' })
  .min(8, 'La contraseña necesita al menos 8 caracteres.')
  .max(100, 'La contraseña es demasiado larga.');
const nombreCompleto = z.string({ message: 'Escribe tu nombre completo empezando por apellidos.' })
  .trim()
  .refine((v) => v.split(/\s+/).length >= 2 && v.length >= 5 && v.length <= 160 &&
                 /^[\p{L}\s.'-]+$/u.test(v),
          'Escribe tu nombre completo empezando por apellidos.')
  .transform(mayusculas);

// Los alumnos del IPN se registran con su correo institucional; docentes y externos pueden usar cualquiera.
// El dominio se puede cambiar con la variable DOMINIO_CORREO_ALUMNO si hiciera falta.
const DOMINIO_ALUMNO = (process.env.DOMINIO_CORREO_ALUMNO || 'alumno.ipn.mx').toLowerCase();
const MENSAJE_DOMINIO = 'Los alumnos deben registrarse con su correo institucional (@' + DOMINIO_ALUMNO + ').';
const correoAlumno = correo.refine((v) => !/^\S+@\S+\.\S+$/.test(v) || v.endsWith('@' + DOMINIO_ALUMNO), MENSAJE_DOMINIO);

const base = { correo, password, nombreCompleto };

const esquemas = {
  alumno: z.object({
    ...base,
    correo: correoAlumno,
    boleta: z.string({ message: 'La boleta debe tener 10 dígitos.' })
      .trim().regex(/^\d{10}$/, 'La boleta debe tener 10 dígitos.'),
    carrera: z.string({ message: 'Elige tu carrera.' })
      .refine((v) => CARRERAS.includes(v), 'Elige tu carrera.')
  }),
  docente: z.object({
    ...base,
    numeroEmpleado: z.string({ message: 'Escribe tu número de empleado.' })
      .trim().regex(/^[A-Za-z0-9]{4,20}$/, 'Escribe tu número de empleado (4 a 20 letras o números).')
  }),
  externo: z.object({
    ...base,
    telefono: z.string({ message: 'El teléfono debe tener 10 dígitos.' })
      .trim().regex(/^\d{10}$/, 'El teléfono debe tener 10 dígitos.'),
    ocupacion: z.string({ message: 'Escribe tu ocupación.' })
      .trim().min(2, 'Escribe tu ocupación.').max(80, 'La ocupación es demasiado larga.')
  })
};

// Devuelve { ok: true, datos } o { ok: false, errores: [mensajes] }
function validarRegistro(cuerpo) {
  const perfil = cuerpo && cuerpo.perfil;
  if (!esquemas[perfil]) return { ok: false, errores: ['Elige tu perfil.'] };
  const r = esquemas[perfil].safeParse(cuerpo);
  if (!r.success) {
    const errores = [...new Set(r.error.issues.map((i) => i.message))];
    return { ok: false, errores };
  }
  return { ok: true, datos: { ...r.data, perfil } };
}

const esquemaLogin = z.object({
  correo,
  password: z.string({ message: 'Escribe tu contraseña.' }).min(1, 'Escribe tu contraseña.').max(100),
  recordar: z.boolean().optional()
});

function validarLogin(cuerpo) {
  const r = esquemaLogin.safeParse(cuerpo || {});
  if (!r.success) return { ok: false, errores: [...new Set(r.error.issues.map((i) => i.message))] };
  return { ok: true, datos: r.data };
}

module.exports = { validarRegistro, validarLogin, DOMINIO_ALUMNO };
