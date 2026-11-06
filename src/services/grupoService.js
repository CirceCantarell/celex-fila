// Reglas de negocio de grupos y calificaciones.
const { ErrorApp } = require('../errores');
const { nombreNivel, etiquetaHistorial } = require('../config/cursos');

const conNombre = (g) => ({ ...g, nivelNombre: nombreNivel(g.curso, g.nivel) });

const MINIMO_APROBATORIO = 80;

function crearGrupoService({ repo }) {
  async function grupoDelDocente(grupoId, usuario) {
    const g = await repo.obtenerGrupo(grupoId);
    if (!g) throw new ErrorApp(404, 'No se encontró el grupo.');
    // Un docente solo puede ver y calificar sus propios grupos.
    if (usuario.rol === 'docente' && g.docenteId !== usuario.id) {
      throw new ErrorApp(403, 'Ese grupo no es tuyo.');
    }
    return g;
  }

  return {
    MINIMO_APROBATORIO,

    listarDocentes: () => repo.listarDocentes(),
    listarGrupos: async () => (await repo.listarGrupos()).map(conNombre),
    listarGruposDeDocente: async (docenteId) => (await repo.listarGrupos({ docenteId })).map(conNombre),

    async crearGrupo(datos) {
      const docente = await repo.buscarDocente(datos.docenteId);
      if (!docente) throw new ErrorApp(400, 'Elige un docente de la lista.');
      const id = await repo.crearGrupo(datos, docente.nombre);
      return { id };
    },

    async asignarDocente(grupoId, docenteId) {
      const docente = await repo.buscarDocente(docenteId);
      if (!docente) throw new ErrorApp(400, 'Elige un docente de la lista.');
      if (!(await repo.asignarDocente(grupoId, docenteId, docente.nombre))) {
        throw new ErrorApp(404, 'No se encontró el grupo.');
      }
    },

    async alumnosDeGrupo(grupoId, usuario) {
      const grupo = await grupoDelDocente(grupoId, usuario);
      const alumnos = await repo.alumnosDeGrupo(grupoId, etiquetaHistorial(grupo.curso, grupo.nivel));
      return { grupo: conNombre(grupo), minimo: MINIMO_APROBATORIO, alumnos };
    },

    async calificar(grupoId, usuario, lista) {
      const grupo = await grupoDelDocente(grupoId, usuario);
      const alumnos = await repo.alumnosDeGrupo(grupoId, etiquetaHistorial(grupo.curso, grupo.nivel));
      const porId = new Map(alumnos.map((a) => [a.usuarioId, a]));
      const items = lista.map((c) => {
        const a = porId.get(c.usuarioId);
        if (!a) throw new ErrorApp(400, 'Hay un alumno que no está inscrito en este grupo.');
        return { usuarioId: c.usuarioId, nivel: etiquetaHistorial(grupo.curso, grupo.nivel), periodo: a.periodo, calificacion: c.calificacion };
      });
      await repo.guardarCalificaciones(items);
      return { guardadas: items.length };
    }
  };
}

module.exports = crearGrupoService;
