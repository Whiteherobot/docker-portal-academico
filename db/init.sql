CREATE TABLE categorias (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE recursos (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(120) NOT NULL,
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  subido_por VARCHAR(80) NOT NULL,
  archivo VARCHAR(64) NOT NULL UNIQUE,      -- nombre en el volumen compartido
  nombre_original VARCHAR(200) NOT NULL,
  tipo VARCHAR(100) NOT NULL,
  tamano INTEGER NOT NULL,
  creado TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Qué pasó y qué réplica de la API lo atendió.
CREATE TABLE registro (
  id SERIAL PRIMARY KEY,
  accion VARCHAR(20) NOT NULL,
  recurso_id INTEGER,
  replica VARCHAR(64) NOT NULL,
  creado TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO categorias (nombre) VALUES
  ('Apuntes'), ('Exámenes resueltos'), ('Guías de práctica'), ('Diapositivas');
