-- Fase 5a-2: una preinscripcion pasa a "inscrita" cuando todos sus documentos quedan aprobados.
--   confirmada = preinscrito (ya tiene lugar, falta entregar documentos)
--   inscrita   = inscrito (documentos aprobados; ya aparece en la lista del docente)
--   cancelada  = lugar liberado
ALTER TABLE inscripciones DROP CONSTRAINT IF EXISTS inscripciones_estado_check;
ALTER TABLE inscripciones ADD CONSTRAINT inscripciones_estado_check
  CHECK (estado IN ('confirmada','inscrita','cancelada'));
