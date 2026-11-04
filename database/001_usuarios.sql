-- Fase 1: usuarios y perfiles
-- Ejecutar en Supabase: SQL Editor -> New query -> Run

CREATE TABLE usuarios (
  id SERIAL PRIMARY KEY,
  correo VARCHAR(120) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  rol VARCHAR(15) NOT NULL CHECK (rol IN ('alumno','administrador','externo')),
  creado_en TIMESTAMP DEFAULT NOW()
);

CREATE TABLE perfiles_alumno (
  usuario_id INT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  boleta VARCHAR(10) UNIQUE NOT NULL,
  nombre VARCHAR(80) NOT NULL,
  apellidos VARCHAR(80) NOT NULL,
  carrera VARCHAR(80),
  telefono VARCHAR(15)
);

CREATE TABLE perfiles_externo (
  usuario_id INT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  nombre VARCHAR(80) NOT NULL,
  apellidos VARCHAR(80) NOT NULL,
  telefono VARCHAR(15),
  procedencia VARCHAR(120)
);

-- Seguridad: bloquea el acceso por la API pública de Supabase.
-- El servidor Node usa el usuario postgres, que ignora RLS.
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE perfiles_alumno ENABLE ROW LEVEL SECURITY;
ALTER TABLE perfiles_externo ENABLE ROW LEVEL SECURITY;