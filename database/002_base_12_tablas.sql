-- =====================================================================
-- 002_base_12_tablas.sql
-- Base de datos APROBADA de 12 tablas, con los cambios acordados:
--   * rol "docente" (Docente/Personal) y tabla perfiles_docente
--   * perfiles segun los mockups (nombre_completo, ocupacion...)
--   * grupos con modalidad Intensivo / Sabatino y becas (maximo 2 por grupo)
--   * fila virtual sin sockets (ultimo_contacto)
-- Requiere haber ejecutado antes 001_usuarios.sql (usuarios, perfiles_alumno,
-- perfiles_externo). Se puede ejecutar mas de una vez sin problema.
-- ATENCION: cambia columnas de los perfiles; actualiza auth.js junto con esto.
-- =====================================================================

-- ---------- 1. usuarios ----------
ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS intentos_fallidos SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bloqueado_hasta TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS codigo_recuperacion VARCHAR(64),
  ADD COLUMN IF NOT EXISTS codigo_expira TIMESTAMPTZ;

DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT conname FROM pg_constraint
           WHERE conrelid = 'usuarios'::regclass AND contype = 'c'
             AND pg_get_constraintdef(oid) ILIKE '%rol%'
  LOOP
    EXECUTE format('ALTER TABLE usuarios DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_rol_check
  CHECK (rol IN ('alumno','docente','externo','administrador'));

-- ---------- 2. perfiles_alumno ----------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'perfiles_alumno' AND column_name = 'apellidos') THEN
    ALTER TABLE perfiles_alumno ADD COLUMN nombre_completo VARCHAR(160);
    UPDATE perfiles_alumno SET nombre_completo = TRIM(apellidos || ' ' || nombre);
    ALTER TABLE perfiles_alumno ALTER COLUMN nombre_completo SET NOT NULL;
    ALTER TABLE perfiles_alumno DROP COLUMN nombre, DROP COLUMN apellidos;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'perfiles_alumno' AND column_name = 'telefono') THEN
    ALTER TABLE perfiles_alumno DROP COLUMN telefono;
  END IF;
END $$;

-- 10 digitos solo para registros nuevos (los de prueba pueden no cumplirlo)
ALTER TABLE perfiles_alumno DROP CONSTRAINT IF EXISTS perfiles_alumno_boleta_10;
ALTER TABLE perfiles_alumno ADD CONSTRAINT perfiles_alumno_boleta_10
  CHECK (boleta::text ~ '^[0-9]{10}$') NOT VALID;

-- ---------- 3. perfiles_externo ----------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'perfiles_externo' AND column_name = 'apellidos') THEN
    ALTER TABLE perfiles_externo ADD COLUMN nombre_completo VARCHAR(160);
    UPDATE perfiles_externo SET nombre_completo = TRIM(apellidos || ' ' || nombre);
    ALTER TABLE perfiles_externo ALTER COLUMN nombre_completo SET NOT NULL;
    ALTER TABLE perfiles_externo DROP COLUMN nombre, DROP COLUMN apellidos;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'perfiles_externo' AND column_name = 'procedencia') THEN
    ALTER TABLE perfiles_externo RENAME COLUMN procedencia TO ocupacion;
  END IF;
END $$;

ALTER TABLE perfiles_externo DROP CONSTRAINT IF EXISTS perfiles_externo_telefono_10;
ALTER TABLE perfiles_externo ADD CONSTRAINT perfiles_externo_telefono_10
  CHECK (telefono::text ~ '^[0-9]{10}$') NOT VALID;

-- ---------- 4. perfiles_docente (Docente/Personal del IPN) ----------
CREATE TABLE IF NOT EXISTS perfiles_docente (
  usuario_id INT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  numero_empleado VARCHAR(20) UNIQUE NOT NULL,
  nombre_completo VARCHAR(160) NOT NULL
);

-- ---------- 5. grupos (oferta academica) ----------
-- Intensivo: lunes a viernes, 2 horas diarias, de 7:00 a 20:00, dura 1 mes.
-- Sabatino: sabados de 11:00 a 16:00, dura 2 meses.
-- Los dias y la duracion dependen de la modalidad, por eso no se guardan aqui.
CREATE TABLE IF NOT EXISTS grupos (
  id SERIAL PRIMARY KEY,
  curso VARCHAR(60) NOT NULL,                 -- idioma: Ingles, Frances...
  nivel SMALLINT NOT NULL CHECK (nivel > 0),  -- se muestra como "Nivel 3"
  nombre_grupo VARCHAR(10) NOT NULL,          -- A, B... (se muestra como 3A)
  docente VARCHAR(100) NOT NULL,              -- instructor del CELEX
  modalidad VARCHAR(10) NOT NULL CHECK (modalidad IN ('intensivo','sabatino')),
  hora_inicio TIME NOT NULL,
  hora_fin TIME NOT NULL,
  fecha_inicio DATE NOT NULL,
  cupo_total SMALLINT NOT NULL CHECK (cupo_total > 0),
  cupo_ocupado SMALLINT NOT NULL DEFAULT 0,
  cupo_becas SMALLINT NOT NULL DEFAULT 2,     -- maximo de alumnos con beca por grupo
  becas_ocupadas SMALLINT NOT NULL DEFAULT 0,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (curso, nivel, nombre_grupo, modalidad),
  CHECK (cupo_ocupado BETWEEN 0 AND cupo_total),
  CHECK (cupo_becas BETWEEN 0 AND cupo_total),
  CHECK (becas_ocupadas BETWEEN 0 AND cupo_becas),
  CHECK (becas_ocupadas <= cupo_ocupado),
  CHECK (
    (modalidad = 'intensivo' AND hora_inicio >= TIME '07:00' AND hora_fin <= TIME '20:00'
       AND hora_fin - hora_inicio = INTERVAL '2 hours')
    OR
    (modalidad = 'sabatino' AND hora_inicio = TIME '11:00' AND hora_fin = TIME '16:00')
  )
);

-- ---------- 6. periodos_inscripcion ----------
CREATE TABLE IF NOT EXISTS periodos_inscripcion (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL,                -- por ejemplo 2026-B
  fecha_apertura TIMESTAMPTZ NOT NULL,
  fecha_cierre TIMESTAMPTZ NOT NULL,
  observaciones TEXT,
  modificado_por INT REFERENCES usuarios(id),
  CHECK (fecha_cierre > fecha_apertura)
);

-- El estado (proximamente, abierto, cerrado) se calcula con la hora del servidor.
CREATE OR REPLACE VIEW vista_periodos WITH (security_invoker = true) AS
SELECT p.*,
  CASE
    WHEN NOW() < p.fecha_apertura THEN 'proximamente'
    WHEN NOW() <= p.fecha_cierre THEN 'abierto'
    ELSE 'cerrado'
  END AS estado
FROM periodos_inscripcion p;

-- ---------- 7. turnos (fila virtual) ----------
CREATE TABLE IF NOT EXISTS turnos (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id),
  tramite VARCHAR(30) NOT NULL DEFAULT 'inscripcion' CHECK (tramite IN ('inscripcion')),
  numero INT NOT NULL,
  estado VARCHAR(12) NOT NULL DEFAULT 'espera'
    CHECK (estado IN ('espera','atendiendo','atendido','expirado','cancelado')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  llamado_en TIMESTAMPTZ,
  expira_en TIMESTAMPTZ,
  desconectado_en TIMESTAMPTZ,
  ultimo_contacto TIMESTAMPTZ NOT NULL DEFAULT NOW(),  -- latido de la consulta periodica
  UNIQUE (tramite, numero)
);
CREATE UNIQUE INDEX IF NOT EXISTS turno_activo_unico
  ON turnos (usuario_id, tramite) WHERE estado IN ('espera','atendiendo');

-- ---------- 8. turnos_log ----------
CREATE TABLE IF NOT EXISTS turnos_log (
  id SERIAL PRIMARY KEY,
  turno_id INT NOT NULL REFERENCES turnos(id) ON DELETE CASCADE,
  evento VARCHAR(20) NOT NULL
    CHECK (evento IN ('ingreso','avance','notificacion','llamada','expiracion',
                      'salida','cancelacion','desconexion','reconexion')),
  fecha_hora TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  detalle TEXT
);

-- ---------- 9. documentos ----------
CREATE TABLE IF NOT EXISTS documentos (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo VARCHAR(30) NOT NULL
    CHECK (tipo IN ('identificacion','comprobante_pago','ficha_inscripcion','constancia_beca')),
  archivo_url TEXT NOT NULL,
  estado VARCHAR(10) NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente','aprobado','rechazado')),
  observaciones TEXT,
  revisado_por INT REFERENCES usuarios(id),
  subido_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revisado_en TIMESTAMPTZ
);

-- ---------- 10. historial_academico ----------
-- El resultado se calcula solo a partir de la calificacion: no puede contradecirla.
-- Escala 0 a 100; se aprueba con 80 o mas.
CREATE TABLE IF NOT EXISTS historial_academico (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nivel VARCHAR(60) NOT NULL,                 -- por ejemplo "Ingles Nivel 3"
  periodo VARCHAR(20) NOT NULL,               -- por ejemplo 2026-B
  calificacion NUMERIC(4,1) NOT NULL CHECK (calificacion BETWEEN 0 AND 100),
  resultado VARCHAR(10) GENERATED ALWAYS AS
    (CASE WHEN calificacion >= 80 THEN 'aprobado' ELSE 'reprobado' END) STORED,
  UNIQUE (usuario_id, nivel, periodo)
);

-- ---------- 11. inscripciones ----------
CREATE TABLE IF NOT EXISTS inscripciones (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id),
  periodo_id INT NOT NULL REFERENCES periodos_inscripcion(id),
  folio VARCHAR(10) UNIQUE NOT NULL CHECK (folio ~ '^INS-[0-9]{6}$'),  -- ej. INS-643828
  codigo_qr VARCHAR(64) UNIQUE NOT NULL,      -- texto que codifica el QR; la imagen se dibuja al mostrarla
  con_beca BOOLEAN NOT NULL DEFAULT FALSE,    -- si uso un lugar de beca al inscribirse
  fecha TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  estado VARCHAR(10) NOT NULL DEFAULT 'confirmada' CHECK (estado IN ('confirmada','cancelada')),
  UNIQUE (usuario_id, periodo_id)             -- una inscripcion por periodo
);

-- ---------- 12. inscripcion_materias ----------
CREATE TABLE IF NOT EXISTS inscripcion_materias (
  id SERIAL PRIMARY KEY,
  inscripcion_id INT NOT NULL REFERENCES inscripciones(id) ON DELETE CASCADE,
  grupo_id INT NOT NULL REFERENCES grupos(id),
  UNIQUE (inscripcion_id, grupo_id)           -- el mismo grupo no se repite
);

-- ---------- Seguridad por filas (el servidor usa el usuario postgres) ----------
ALTER TABLE perfiles_docente ENABLE ROW LEVEL SECURITY;
ALTER TABLE grupos ENABLE ROW LEVEL SECURITY;
ALTER TABLE periodos_inscripcion ENABLE ROW LEVEL SECURITY;
ALTER TABLE turnos ENABLE ROW LEVEL SECURITY;
ALTER TABLE turnos_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE documentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE historial_academico ENABLE ROW LEVEL SECURITY;
ALTER TABLE inscripciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE inscripcion_materias ENABLE ROW LEVEL SECURITY;
