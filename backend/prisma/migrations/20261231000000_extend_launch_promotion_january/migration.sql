BEGIN;

UPDATE "CampaniaPromocional"
SET "finNuevosRegistros" = TIMESTAMP '2027-02-01 03:00:00',
    "estado" = CASE
      WHEN "estado" = 'FINALIZADA' THEN 'PAUSADA'::"EstadoCampaniaPromocional"
      ELSE "estado"
    END,
    "mostrarEnSitio" = CASE
      WHEN "estado" = 'FINALIZADA' THEN false
      ELSE "mostrarEnSitio"
    END,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "codigo" = 'AGROMANAGER_PRO_LANZAMIENTO_2026'
  AND "finNuevosRegistros" = TIMESTAMP '2027-01-01 03:00:00';

COMMIT;
