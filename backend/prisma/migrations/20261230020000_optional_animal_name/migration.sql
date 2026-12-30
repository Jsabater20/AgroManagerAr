BEGIN;

ALTER TABLE "Animal" ALTER COLUMN "nombre" DROP NOT NULL;
ALTER TABLE "Animal" ADD CONSTRAINT "Animal_nombre_o_caravana_check"
  CHECK (NULLIF(btrim("nombre"), '') IS NOT NULL OR NULLIF(btrim("caravana"), '') IS NOT NULL) NOT VALID;

COMMIT;
