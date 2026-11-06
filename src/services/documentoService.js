// Reglas de los documentos: cuales pide cada perfil, ventana para subirlos,
// revision del admin y liberacion de lugares cuando no se entregan a tiempo.
const { ErrorApp } = require('../errores');
const { nombreNivel } = require('../config/cursos');

const DIA = 24 * 3600 * 1000;

const ETIQUETAS = {
  identificacion: { alumno: 'Credencial vigente', externo: 'INE o CURP' },
  ficha_inscripcion: 'Hoja de registro firmada',
  comprobante_pago: 'Comprobante de pago (ticket o transferencia)',
  constancia_beca: 'Kardex (para tu beca)'
};

// Documentos que debe entregar cada persona
function requisitos(rol, conBeca) {
  const lista = [
    { tipo: 'identificacion', etiqueta: ETIQUETAS.identificacion[rol === 'alumno' ? 'alumno' : 'externo'] },
    { tipo: 'ficha_inscripcion', etiqueta: ETIQUETAS.ficha_inscripcion }
  ];
  if (conBeca) lista.push({ tipo: 'constancia_beca', etiqueta: ETIQUETAS.constancia_beca });   // con beca no se paga
  else lista.push({ tipo: 'comprobante_pago', etiqueta: ETIQUETAS.comprobante_pago });
  return lista;
}

// La ventana empieza cuando cierra la preinscripcion y dura DIAS_DOCUMENTOS dias
function ventana(fechaCierre, ahora, dias) {
  const desde = new Date(fechaCierre), hasta = new Date(desde.getTime() + dias * DIA);
  const estado = ahora < desde ? 'antes' : ahora <= hasta ? 'abierta' : 'cerrada';
  return { desde: desde.toISOString(), hasta: hasta.toISOString(), estado };
}

// Detecta el tipo real del archivo por su contenido (no por lo que diga el navegador)
function detectarArchivo(b) {
  if (b.length > 4 && b.slice(0, 5).toString('latin1') === '%PDF-') return { mime: 'application/pdf', ext: 'pdf' };
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (b.length > 7 && b[0] === 0x89 && b.slice(1, 4).toString('latin1') === 'PNG') return { mime: 'image/png', ext: 'png' };
  return null;
}
const MIME_POR_EXT = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png' };

// Una preinscripcion esta completa cuando cada documento requerido existe y no fue rechazado
function faltantes(rol, conBeca, ultimos) {
  const porTipo = new Map(ultimos.map((d) => [d.tipo, d]));
  return requisitos(rol, conBeca).filter((r) => { const d = porTipo.get(r.tipo); return !d || d.estado === 'rechazado'; });
}

function crearDocumentoService({ repo, almacenamiento, alumnoRepo, usuarioRepo, config, ahora = () => new Date() }) {
  async function actual(usuarioId) {
    const ins = await repo.inscripcionActual(usuarioId);
    if (!ins) throw new ErrorApp(404, 'Todavía no tienes una preinscripción.');
    return ins;
  }

  return {
    requisitos, ventana, detectarArchivo, faltantes,

    async estado(usuarioId) {
      const ins = await actual(usuarioId);
      const v = ventana(ins.fechaCierre, ahora(), config.DIAS_DOCUMENTOS);
      const ultimos = await repo.ultimosDocumentos(usuarioId, ins.fecha);
      const porTipo = new Map(ultimos.map((d) => [d.tipo, d]));
      return {
        folio: ins.folio, periodo: ins.periodo, conBeca: ins.conBeca, cancelada: ins.estado === 'cancelada', inscrita: ins.estado === 'inscrita', ventana: v,
        documentos: requisitos(ins.rol, ins.conBeca).map((r) => ({
          ...r, subido: porTipo.has(r.tipo) ? { id: porTipo.get(r.tipo).id, estado: porTipo.get(r.tipo).estado, observaciones: porTipo.get(r.tipo).observaciones } : null }))
      };
    },

    async subir(usuarioId, tipo, buffer) {
      const ins = await actual(usuarioId);
      if (ins.estado === 'inscrita') throw new ErrorApp(409, 'Ya estás inscrito: tus documentos están aprobados.');
      if (ins.estado !== 'confirmada') throw new ErrorApp(409, 'Tu preinscripción fue cancelada y tu lugar se liberó.');
      const v = ventana(ins.fechaCierre, ahora(), config.DIAS_DOCUMENTOS);
      if (v.estado === 'antes') throw new ErrorApp(409, 'Los documentos se suben cuando termina la preinscripción.');
      if (v.estado === 'cerrada') throw new ErrorApp(409, 'Ya terminó el plazo para subir documentos.');
      if (!requisitos(ins.rol, ins.conBeca).some((r) => r.tipo === tipo)) throw new ErrorApp(400, 'Ese documento no se te pide.');
      if (!buffer || !buffer.length) throw new ErrorApp(400, 'Elige un archivo.');
      if (buffer.length > config.MAX_BYTES) throw new ErrorApp(413, `El archivo pesa más de ${Math.round(config.MAX_BYTES / 1048576)} MB.`);
      const arch = detectarArchivo(buffer);
      if (!arch) throw new ErrorApp(400, 'El archivo debe ser PDF, JPG o PNG.');
      const previo = (await repo.ultimosDocumentos(usuarioId, ins.fecha)).find((d) => d.tipo === tipo);
      if (previo && previo.estado !== 'rechazado') throw new ErrorApp(409, previo.estado === 'aprobado' ? 'Ese documento ya fue aprobado.' : 'Ese documento ya está en revisión.');
      const ruta = `${usuarioId}/${tipo}-${ahora().getTime()}.${arch.ext}`;
      await almacenamiento.guardar(ruta, buffer, arch.mime);
      return { id: await repo.crearDocumento(usuarioId, tipo, ruta) };
    },

    // Descargar un archivo: solo su dueno o un administrador
    async archivo(documentoId, usuario) {
      const d = await repo.obtenerDocumento(documentoId);
      if (!d || (usuario.rol !== 'administrador' && d.usuarioId !== usuario.id)) throw new ErrorApp(404, 'No se encontró el documento.');
      const ext = d.archivoUrl.split('.').pop();
      if (!MIME_POR_EXT[ext]) throw new ErrorApp(404, 'Este documento no tiene archivo.');
      return { buffer: await almacenamiento.leer(d.archivoUrl), mime: MIME_POR_EXT[ext] };
    },

    // Datos de la hoja de registro para imprimir
    async hoja(usuarioId) {
      const ins = await actual(usuarioId);
      const [perfil, completa] = await Promise.all([usuarioRepo.obtenerPerfil(usuarioId), alumnoRepo.miInscripcion(usuarioId)]);
      const grupos = ((completa && completa.grupos) || []).map((g) => ({ ...g, nivelNombre: nombreNivel(g.curso, g.nivel) }));
      return {
        folio: ins.folio, codigoQr: ins.codigoQr, periodo: ins.periodo, conBeca: ins.conBeca, cancelada: ins.estado === 'cancelada',
        persona: { nombre: perfil.nombre_completo, correo: perfil.correo, boleta: perfil.boleta || null, carrera: perfil.carrera || null, telefono: perfil.telefono || null },
        grupos
      };
    },

    // ---- administrador ----
    async revisar(documentoId, { estado, observaciones }, adminId) {
      if (!['aprobado', 'rechazado'].includes(estado)) throw new ErrorApp(400, 'Elige aprobar o rechazar.');
      const obs = (observaciones || '').trim();
      if (estado === 'rechazado' && obs.length < 3) throw new ErrorApp(400, 'Escribe por qué se rechaza el documento.');
      const d = await repo.obtenerDocumento(documentoId);
      if (!d) throw new ErrorApp(404, 'No se encontró el documento.');
      const ins = await repo.inscripcionActual(d.usuarioId);
      const ok = await repo.revisar({ documento: d, estado, observaciones: obs.slice(0, 500), adminId, inscripcion: ins });
      if (!ok) throw new ErrorApp(409, 'Ese documento ya fue revisado.');
      // Si con esto ya estan aprobados todos los documentos que se le piden, queda inscrito
      let inscrito = false;
      if (estado === 'aprobado' && ins && ins.estado === 'confirmada') {
        const ultimos = await repo.ultimosDocumentos(d.usuarioId, ins.fecha);
        const porTipo = new Map(ultimos.map((x) => [x.tipo, x]));
        const completo = requisitos(ins.rol, ins.conBeca).every((r) => porTipo.has(r.tipo) && porTipo.get(r.tipo).estado === 'aprobado');
        if (completo) inscrito = await repo.marcarInscrita(ins.id);
      }
      return { beca_retirada: estado === 'rechazado' && d.tipo === 'constancia_beca' && !!(ins && ins.conBeca), inscrito };
    },

    async panel() {
      const lista = await repo.inscripcionesDelPeriodo();
      const ids = lista.map((i) => i.id);
      const [grupos, docs] = await Promise.all([repo.gruposDeInscripciones(ids), repo.documentosDeUsuarios(ids)]);
      return lista.map((i) => {
        const mios = docs.filter((d) => d.usuarioId === i.usuarioId);
        const porTipo = new Map(mios.map((d) => [d.tipo, d]));
        return {
          id: i.id, folio: i.folio, nombre: i.nombre, correo: i.correo, rol: i.rol, boleta: i.boleta || null, conBeca: i.conBeca,
          estado: i.estado, cancelada: i.estado === 'cancelada', inscrita: i.estado === 'inscrita',
          grupos: grupos.filter((g) => g.inscripcionId === i.id).map((g) => `${g.curso} ${nombreNivel(g.curso, g.nivel)} (${g.nombreGrupo})`),
          gruposDetalle: grupos.filter((g) => g.inscripcionId === i.id).map((g) => ({
            id: g.grupoId, etiqueta: `${g.curso} ${nombreNivel(g.curso, g.nivel)} · ${g.nombreGrupo} · ${g.modalidad === 'intensivo' ? 'Intensivo' : 'Sabatino'} ${g.horaInicio} a ${g.horaFin}` })),
          documentos: requisitos(i.rol, i.conBeca).map((r) => ({ tipo: r.tipo, etiqueta: r.etiqueta, id: porTipo.has(r.tipo) ? porTipo.get(r.tipo).id : null,
            estado: porTipo.has(r.tipo) ? porTipo.get(r.tipo).estado : 'sin_subir', observaciones: porTipo.has(r.tipo) ? porTipo.get(r.tipo).observaciones : null }))
        };
      });
    },

    // Cancela las preinscripciones cuyo plazo vencio sin entregar todo, y libera sus lugares
    async liberarVencidas() {
      const vencidas = await repo.vencidas(config.DIAS_DOCUMENTOS);
      let liberadas = 0;
      for (const i of vencidas) {
        const ultimos = await repo.ultimosDocumentos(i.usuarioId, i.fecha);
        if (faltantes(i.rol, i.conBeca, ultimos).length && await repo.liberar(i.id)) liberadas += 1;
      }
      return { liberadas };
    },

    async cerrarPeriodoAhora(periodoId, adminId) {
      if (!(await repo.cerrarPeriodoAhora(periodoId, adminId))) throw new ErrorApp(409, 'Ese periodo no está abierto.');
    }
  };
}

module.exports = crearDocumentoService;
