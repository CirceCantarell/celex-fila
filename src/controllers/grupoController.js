const { ErrorApp } = require('../errores');
const { validarGrupo, validarCalificaciones, validarId } = require('../validaciones/grupos');

function responderError(res, err) {
  if (err instanceof ErrorApp) return res.status(err.status).json({ error: err.mensaje });
  console.error(err);
  return res.status(500).json({ error: 'Error en el servidor.' });
}

function crearGrupoController(service) {
  const idDe = (req, res) => {
    const id = validarId(req.params.id);
    if (!id) res.status(400).json({ error: 'Grupo no válido.' });
    return id;
  };
  return {
    async docentes(req, res) {
      try { res.json({ docentes: await service.listarDocentes() }); } catch (e) { responderError(res, e); }
    },
    async grupos(req, res) {
      try { res.json({ grupos: await service.listarGrupos() }); } catch (e) { responderError(res, e); }
    },
    async crear(req, res) {
      const v = validarGrupo(req.body);
      if (!v.ok) return res.status(400).json({ errores: v.errores });
      try { res.status(201).json(await service.crearGrupo(v.datos)); } catch (e) { responderError(res, e); }
    },
    async asignarDocente(req, res) {
      const id = idDe(req, res); if (!id) return;
      const docenteId = validarId(req.body && req.body.docenteId);
      if (!docenteId) return res.status(400).json({ error: 'Elige un docente de la lista.' });
      try { await service.asignarDocente(id, docenteId); res.json({ mensaje: 'Docente asignado.' }); }
      catch (e) { responderError(res, e); }
    },
    async misGrupos(req, res) {
      try { res.json({ grupos: await service.listarGruposDeDocente(req.usuario.id) }); } catch (e) { responderError(res, e); }
    },
    async alumnos(req, res) {
      const id = idDe(req, res); if (!id) return;
      try { res.json(await service.alumnosDeGrupo(id, req.usuario)); } catch (e) { responderError(res, e); }
    },
    async calificar(req, res) {
      const id = idDe(req, res); if (!id) return;
      const v = validarCalificaciones(req.body);
      if (!v.ok) return res.status(400).json({ errores: v.errores });
      try { res.json(await service.calificar(id, req.usuario, v.datos)); } catch (e) { responderError(res, e); }
    }
  };
}

module.exports = crearGrupoController;
