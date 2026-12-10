BEGIN;

ALTER TABLE usuario
  ADD COLUMN IF NOT EXISTS correo_verificado boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS verificacion_usuario (
  id_verificacion uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_usuario uuid NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
  codigo_hash varchar(64) NOT NULL,
  expira_en timestamp without time zone NOT NULL,
  intentos integer NOT NULL DEFAULT 0 CHECK (intentos BETWEEN 0 AND 5),
  usado boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS ix_verificacion_usuario_pendiente
  ON verificacion_usuario (id_usuario, usado, expira_en DESC);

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
