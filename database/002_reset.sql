-- =====================================================================
-- 002_reset.sql  (OPCIONAL)
-- Quita las tablas que crearon versiones anteriores del 002 (la normalizada
-- de 20 tablas) para empezar limpio. NO toca usuarios ni los perfiles.
-- Ejecutalo solo si esas tablas no tienen datos que quieras conservar.
-- =====================================================================
DROP VIEW IF EXISTS vista_historial, vista_periodos;
DROP TABLE IF EXISTS inscripcion_materias, inscripciones, historial_academico, documentos,
  turnos_log, turnos, periodo_ajustes, periodos_inscripcion, horarios_grupo, grupos,
  modalidades, docentes, niveles, cursos, tramites, carreras CASCADE;
