// Reglas de la inscripcion: turno vigente, un grupo por idioma, sin traslapes,
// cupo, beca (maximo 2 por grupo, solo con constancia aprobada) y folio.
const crypto = require('node:crypto');
const { ErrorApp } = require('../errores');
const { nombreNivel, etiquetaHistorial } = require('../config/cursos');

const MESES = { intensivo: 1, sabatino: 2 };   // duracion de cada modalidad

function fechaFin(g) {
  const f = new Date(g.fechaInicio + 'T00:00:00Z');
  f.setUTCMonth(f.getUTCMonth() + MESES[g.modalidad]);
  return f;
}

// Intensivo es de lunes a viernes y sabatino solo sabados: modalidades distintas nunca coinciden.
function seTraslapan(a, b) {
  if (a.modalidad !== b.modalidad) return false;
  const fechas = new Date(a.fechaInicio + 'T00:00:00Z') < fechaFin(b) && new Date(b.fechaInicio + 'T00:00:00Z') < fechaFin(a);
  const horas = a.horaInicio < b.horaFin && b.horaInicio < a.horaFin;
  return fechas && horas;
}

// Para cursar un nivel hay que haber aprobado el anterior (el primer nivel de cada idioma no pide nada).
function requisitoFaltante(g, aprobados) {
  if (g.nivel <= 1) return null;
  if (aprobados.has(etiquetaHistorial(g.curso, g.nivel - 1))) return null;
  return `Necesitas aprobar ${g.curso} ${nombreNivel(g.curso, g.nivel - 1)} para cursar ${g.curso} ${nombreNivel(g.curso, g.nivel)}.`;
}

const nombreGrupo = (g) => `${g.curso} ${nombreNivel(g.curso, g.nivel)} (${g.nombreGrupo})`;
const conNombre = (g) => ({ ...g, nivelNombre: nombreNivel(g.curso, g.nivel) });

function crearInscripcionService({ repo, folio = () => 'INS-' + String(crypto.randomInt(0, 1000000)).padStart(6, '0') }) {
  return {
    seTraslapan,
    requisitoFaltante,

    // Lo que ve la persona al llegar su turno
    async oferta(usuarioId, rol) {
      const turno = await repo.turnoVigente(usuarioId);
      if (!turno) throw new ErrorApp(403, 'Necesitas tener turno para preinscribirte. Entra a la fila virtual.');
      const periodo = await repo.periodoAbierto();
      if (!periodo) throw new ErrorApp(409, 'No hay un periodo de preinscripción abierto.');
      if (await repo.yaInscrito(usuarioId, periodo.id)) throw new ErrorApp(409, 'Ya tienes una preinscripción en este periodo.');
      const aprobados = new Set(await repo.niveles_aprobados(usuarioId));
      const grupos = (await repo.oferta()).map((g) => ({ ...conNombre(g), lugaresLibres: g.cupoTotal - g.cupoOcupado, becasLibres: g.cupoBecas - g.becasOcupadas, requisito: g.cupoOcupado >= g.cupoTotal ? 'Sin cupo' : requisitoFaltante(g, aprobados) }));
      return { periodo: periodo.nombre, segundosRestantes: turno.segundosRestantes, puedeSolicitarBeca: rol === 'alumno', grupos };
    },

    async inscribir(usuarioId, { grupoIds, conBeca, rol }) {
      return repo.transaccion(async (tx) => {
        const turno = await tx.turnoVigente(usuarioId);
        if (!turno) throw new ErrorApp(403, 'Tu turno ya no está vigente. Vuelve a la fila virtual.');
        const periodo = await tx.periodoAbierto();
        if (!periodo) throw new ErrorApp(409, 'No hay un periodo de preinscripción abierto.');
        if (await tx.yaInscrito(usuarioId, periodo.id)) throw new ErrorApp(409, 'Ya tienes una preinscripción en este periodo.');

        const grupos = await tx.gruposBloqueados(grupoIds);
        if (grupos.length !== grupoIds.length || grupos.some((g) => !g.activo)) throw new ErrorApp(400, 'Hay un grupo que ya no está disponible.');

        const aprobados = new Set(await tx.nivelesAprobados(usuarioId));
        for (const g of grupos) { const falta = requisitoFaltante(g, aprobados); if (falta) throw new ErrorApp(403, falta); }

        const idiomas = new Set();
        for (const g of grupos) {
          if (idiomas.has(g.curso)) throw new ErrorApp(400, `Solo puedes elegir un grupo de ${g.curso}.`);
          idiomas.add(g.curso);
        }
        for (let i = 0; i < grupos.length; i++) for (let j = i + 1; j < grupos.length; j++) {
          if (seTraslapan(grupos[i], grupos[j])) throw new ErrorApp(400, `${nombreGrupo(grupos[i])} y ${nombreGrupo(grupos[j])} se traslapan en horario.`);
        }
        for (const g of grupos) if (g.cupoOcupado >= g.cupoTotal) throw new ErrorApp(409, `${nombreGrupo(g)} ya no tiene lugares.`);

        if (conBeca) {
          if (rol !== 'alumno') throw new ErrorApp(403, 'La beca es solo para alumnos del IPN.');
          for (const g of grupos) if (g.becasOcupadas >= g.cupoBecas) throw new ErrorApp(409, `${nombreGrupo(g)} ya no tiene lugares de beca.`);
        }

        let ins = null, codigo = null, num = null;
        for (let intento = 0; intento < 5 && !ins; intento++) {
          num = folio(); codigo = crypto.randomBytes(16).toString('hex');
          ins = await tx.crearInscripcion(usuarioId, periodo.id, num, codigo, !!conBeca);
        }
        if (!ins) throw new ErrorApp(500, 'No se pudo generar tu folio. Intenta de nuevo.');
        for (const g of grupos) { await tx.agregarGrupo(ins.id, g.id); await tx.ocuparLugar(g.id, !!conBeca); }
        await tx.cerrarTurno(turno.id);
        return { folio: num, periodo: periodo.nombre, conBeca: !!conBeca, grupos: grupos.map(conNombre) };
      });
    }
  };
}

module.exports = crearInscripcionService;
