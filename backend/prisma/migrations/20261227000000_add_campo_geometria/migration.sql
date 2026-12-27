-- Preserva los campos existentes; el contorno es opcional.
ALTER TABLE "Campo" ADD COLUMN "geometria" JSONB;
