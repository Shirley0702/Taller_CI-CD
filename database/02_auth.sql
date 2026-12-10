BEGIN;

ALTER TABLE usuario
  ADD COLUMN IF NOT EXISTS correo_verificado boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS verificacion_usuario (
  id_verificacion uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_usuario uuid NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
  codigo_hash varchar(64) NOT NULL,
  vence_en timestamp with time zone NOT NULL,
  intentos integer NOT NULL DEFAULT 0 CHECK (intentos BETWEEN 0 AND 5),
  usado boolean NOT NULL DEFAULT false,
  fecha_creacion timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'verificacion_usuario' AND column_name = 'expira_en'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'verificacion_usuario' AND column_name = 'vence_en'
  ) THEN
    ALTER TABLE verificacion_usuario RENAME COLUMN expira_en TO vence_en;
  END IF;
END $$;

ALTER TABLE verificacion_usuario
  ADD COLUMN IF NOT EXISTS fecha_creacion timestamp with time zone
  NOT NULL DEFAULT CURRENT_TIMESTAMP;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'verificacion_usuario'
      AND column_name = 'vence_en'
      AND data_type = 'timestamp without time zone'
  ) THEN
    ALTER TABLE verificacion_usuario
      ALTER COLUMN vence_en TYPE timestamp with time zone
      USING vence_en AT TIME ZONE 'UTC';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_verificacion_usuario_pendiente
  ON verificacion_usuario (id_usuario, usado, fecha_creacion DESC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'persona_correo_key'
  ) THEN
    ALTER TABLE persona ADD CONSTRAINT persona_correo_key UNIQUE (correo);
  END IF;
END $$;

INSERT INTO rol (nombre, descripcion, estado)
VALUES
  ('ADMINISTRADOR', 'Administración completa del sistema', true),
  ('LECTOR', 'Consulta y uso de servicios de biblioteca', true),
  ('OPERADOR', 'Gestión operativa de la biblioteca', true)
ON CONFLICT (nombre) DO UPDATE
SET descripcion = EXCLUDED.descripcion,
    estado = true;

COMMIT;
