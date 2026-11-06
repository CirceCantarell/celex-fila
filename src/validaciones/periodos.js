const { z } = require('zod');

const esquema = z.object({
  nombre: z.string({ message: 'Escribe el nombre del periodo.' }).trim().min(2, 'Escribe el nombre del periodo.').max(60, 'El nombre es demasiado largo.'),
  fechaApertura: z.string({ message: 'Elige cuándo abre la inscripción.' }).datetime({ message: 'Elige cuándo abre la inscripción.' }),
  fechaCierre: z.string({ message: 'Elige cuándo cierra la inscripción.' }).datetime({ message: 'Elige cuándo cierra la inscripción.' }),
  observaciones: z.string().trim().max(500, 'Las observaciones son demasiado largas.').optional()
});

function validarPeriodo(cuerpo) {
  const r = esquema.safeParse(cuerpo || {});
  if (!r.success) return { ok: false, errores: [...new Set(r.error.issues.map((i) => i.message))] };
  if (new Date(r.data.fechaCierre) <= new Date(r.data.fechaApertura)) {
    return { ok: false, errores: ['El cierre debe ser después de la apertura.'] };
  }
  return { ok: true, datos: r.data };
}
module.exports = { validarPeriodo };
