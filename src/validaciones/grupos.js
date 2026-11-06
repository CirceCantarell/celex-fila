const { z } = require('zod');
const { existeCurso, existeNivel } = require('../config/cursos');

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const esquemaGrupo = z.object({
  curso: z.string({ message: 'Elige el idioma.' }).refine(existeCurso, 'Elige el idioma.'),
  nivel: z.coerce.number({ message: 'El nivel debe ser un número.' }).int('Elige el nivel.').min(1, 'Elige el nivel.'),
  nombreGrupo: z.string({ message: 'Escribe la letra del grupo.' }).trim().toUpperCase().regex(/^[A-Z]{1,3}$/, 'El grupo se escribe con letras, por ejemplo A.'),
  modalidad: z.enum(['intensivo', 'sabatino'], { message: 'Elige la modalidad.' }),
  horaInicio: z.string().regex(HORA, 'Elige la hora de inicio.').optional(),
  fechaInicio: z.string({ message: 'Elige la fecha de inicio.' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha de inicio.'),
  cupoTotal: z.coerce.number({ message: 'El cupo debe ser un número.' }).int('El cupo debe ser un número entero.').min(1, 'El cupo debe ser 1 o mayor.').max(60, 'El cupo máximo es 60.'),
  docenteId: z.coerce.number({ message: 'Elige al docente.' }).int('Elige al docente.').positive('Elige al docente.')
});

// Intensivo: la hora de inicio va de 07:00 a 18:00 y dura 2 horas.
// Sabatino: siempre de 11:00 a 16:00.
function validarGrupo(cuerpo) {
  const r = esquemaGrupo.safeParse(cuerpo || {});
  if (!r.success) return { ok: false, errores: [...new Set(r.error.issues.map((i) => i.message))] };
  const d = r.data;
  if (!existeNivel(d.curso, d.nivel)) return { ok: false, errores: ['Ese nivel no existe en ' + d.curso + '.'] };
  if (Number.isNaN(Date.parse(d.fechaInicio))) return { ok: false, errores: ['Elige la fecha de inicio.'] };
  let horaInicio, horaFin;
  if (d.modalidad === 'sabatino') {
    horaInicio = '11:00'; horaFin = '16:00';
  } else {
    if (!d.horaInicio) return { ok: false, errores: ['Elige la hora de inicio.'] };
    const h = Number(d.horaInicio.slice(0, 2));
    if (d.horaInicio.slice(3) !== '00' || h < 7 || h > 18) {
      return { ok: false, errores: ['El intensivo empieza en punto entre 7:00 y 18:00.'] };
    }
    horaInicio = d.horaInicio;
    horaFin = String(h + 2).padStart(2, '0') + ':00';
  }
  return { ok: true, datos: { ...d, horaInicio, horaFin } };
}

const esquemaCalificaciones = z.object({
  calificaciones: z.array(z.object({
    usuarioId: z.coerce.number().int().positive(),
    calificacion: z.coerce.number({ message: 'Cada calificación debe ser un número de 0 a 100.' })
      .min(0, 'Las calificaciones van de 0 a 100.').max(100, 'Las calificaciones van de 0 a 100.')
  })).min(1, 'No hay calificaciones que guardar.').max(100)
});

function validarCalificaciones(cuerpo) {
  const r = esquemaCalificaciones.safeParse(cuerpo || {});
  if (!r.success) return { ok: false, errores: [...new Set(r.error.issues.map((i) => i.message))] };
  const lista = r.data.calificaciones.map((c) => ({ usuarioId: c.usuarioId, calificacion: Math.round(c.calificacion * 10) / 10 }));
  if (new Set(lista.map((c) => c.usuarioId)).size !== lista.length) return { ok: false, errores: ['Hay alumnos repetidos.'] };
  return { ok: true, datos: lista };
}

const validarId = (v) => (/^\d{1,9}$/.test(String(v)) ? Number(v) : null);

module.exports = { validarGrupo, validarCalificaciones, validarId };
