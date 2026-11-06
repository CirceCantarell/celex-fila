-- 003_docente_y_escala_100.sql
-- Ejecutar DESPUES de 002_base_12_tablas.sql. Se puede correr mas de una vez.
--  * Calificaciones de 0 a 100; se aprueba con 80 o mas.
--  * El docente imparte grupos: grupos.docente_id.

-- historial_academico: la columna "resultado" es generada y no se puede
-- modificar, asi que se vuelve a crear junto con las reglas nuevas.
ALTER TABLE historial_academico DROP CONSTRAINT IF EXISTS historial_academico_calificacion_check;
ALTER TABLE historial_academico DROP COLUMN IF EXISTS resultado;
ALTER TABLE historial_academico
  ADD CONSTRAINT historial_academico_calificacion_check CHECK (calificacion BETWEEN 0 AND 100);
ALTER TABLE historial_academico ADD COLUMN resultado VARCHAR(10) GENERATED ALWAYS AS
  (CASE WHEN calificacion >= 80 THEN 'aprobado' ELSE 'reprobado' END) STORED;
-- NUMERIC(4,1) alcanza hasta 999.9, suficiente para 100.0

-- grupos: docente que lo imparte (puede quedar vacio hasta que el admin lo asigne)
ALTER TABLE grupos ADD COLUMN IF NOT EXISTS docente_id INT REFERENCES usuarios(id);
CREATE INDEX IF NOT EXISTS idx_grupos_docente ON grupos(docente_id);
