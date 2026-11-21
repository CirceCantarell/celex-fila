// Reglas de la fila virtual. Funciona por consulta periodica: cada vez que
// la persona pregunta por su turno, tambien avisa que sigue conectada.
const { ErrorApp } = require('../errores');

const MENSAJE_PERIODO = {
  proximamente: 'La preinscripción todavía no abre.'
};

function crearFilaService({ repo, config }) {
  async function vista(usuarioId, periodo, turno) {
    return {
      periodo: periodo && { nombre: periodo.nombre, estado: periodo.estado, fechaApertura: periodo.fechaApertura, fechaCierre: periodo.fechaCierre },
      inscrito: false,
      turno,
      minutosTurno: config.MINUTOS_TURNO,
      minutosGracia: config.MINUTOS_ABANDONO
    };
  }

  function armarTurno(d) {
    if (d.estado === 'espera') {
      return { numero: d.numero, estado: 'espera', posicion: d.posicion, esperaMinutos: d.posicion * config.MINUTOS_POR_PERSONA };
    }
    return { numero: d.numero, estado: 'atendiendo', segundosRestantes: d.segundosRestantes };
  }

  return {
    // Se consulta cada 5 segundos desde la pagina de la fila
    async miTurno(usuarioId) {
      const periodo = await repo.periodoVigente();
      if (!periodo) return vista(usuarioId, null, null);
      if (await repo.yaInscrito(usuarioId, periodo.id)) {
        const v = await vista(usuarioId, periodo, null); v.inscrito = true; return v;
      }
      const turno = await repo.conCandado(async (c) => {
        const activo = await repo.turnoActivo(c, usuarioId);
        if (!activo) return null;
        const reconectado = await repo.tocar(c, activo.id);
        await repo.avanzar(c, config);
        const d = await repo.detalleTurno(c, activo.id);
        if (d.estado !== 'espera' && d.estado !== 'atendiendo') return { numero: d.numero, estado: d.estado };
        return { ...armarTurno(d), reconectado };
      });
      if (turno) return vista(usuarioId, periodo, turno);
      const ultimo = await repo.ultimoTurno(usuarioId, periodo.fechaApertura);
      return vista(usuarioId, periodo, ultimo && ['expirado', 'cancelado'].includes(ultimo.estado)
        ? { numero: ultimo.numero, estado: ultimo.estado } : null);
    },

    async tomarTurno(usuarioId) {
      const periodo = await repo.periodoVigente();
      if (!periodo) throw new ErrorApp(409, 'No hay un periodo de preinscripción abierto.');
      if (periodo.estado !== 'abierto') throw new ErrorApp(409, MENSAJE_PERIODO[periodo.estado] || 'La inscripción no está abierta.');
      if (await repo.yaInscrito(usuarioId, periodo.id)) throw new ErrorApp(409, 'Ya tienes una preinscripción en este periodo.');
      await repo.conCandado(async (c) => {
        let activo = await repo.turnoActivo(c, usuarioId);
        if (!activo) {
          const id = await repo.crearTurno(c, usuarioId);
          activo = { id };
        }
        await repo.avanzar(c, config);
      });
      return this.miTurno(usuarioId);
    },

    async cancelar(usuarioId) {
      await repo.conCandado(async (c) => {
        const activo = await repo.turnoActivo(c, usuarioId);
        if (activo) {
          await repo.cancelar(c, activo.id);
          await repo.avanzar(c, config);    // alguien mas puede pasar
        }
      });
      return this.miTurno(usuarioId);
    }
  };
}

module.exports = crearFilaService;
