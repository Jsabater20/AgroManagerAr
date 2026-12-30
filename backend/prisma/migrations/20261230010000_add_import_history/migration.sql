BEGIN;

ALTER TABLE "ImportacionConfirmada"
  ADD COLUMN "trazabilidad" JSONB,
  ADD COLUMN "origen" JSONB,
  ADD COLUMN "cantidad" INTEGER,
  ADD COLUMN "revertidaAt" TIMESTAMP(3),
  ADD COLUMN "revertidaPorId" INTEGER,
  ADD COLUMN "revertidaPorNombre" TEXT,
  ADD COLUMN "motivoReversion" TEXT;

CREATE FUNCTION "proteger_recurso_importacion"() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  recurso_tipo TEXT;
  recurso_id INTEGER;
  tabla_destino TEXT;
  encontrado INTEGER;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (to_jsonb(NEW)->>'recursoId') IS NOT DISTINCT FROM (to_jsonb(OLD)->>'recursoId')
      AND (to_jsonb(NEW)->>'recursoTipo') IS NOT DISTINCT FROM (to_jsonb(OLD)->>'recursoTipo')
      AND (to_jsonb(NEW)->>'tipoRecurso') IS NOT DISTINCT FROM (to_jsonb(OLD)->>'tipoRecurso') THEN
      RETURN NEW;
    END IF;
  END IF;
  recurso_tipo := upper(coalesce(to_jsonb(NEW)->>'recursoTipo', to_jsonb(NEW)->>'tipoRecurso', ''));
  recurso_id := (to_jsonb(NEW)->>'recursoId')::integer;
  IF recurso_id IS NULL THEN RETURN NEW; END IF;
  tabla_destino := CASE recurso_tipo
    WHEN 'ANIMAL' THEN 'Animal'
    WHEN 'MAQUINARIA' THEN 'Maquinaria'
    WHEN 'SIEMBRA' THEN 'Siembra'
    WHEN 'INSUMO' THEN 'Insumo'
    WHEN 'TAREA' THEN 'TareaRural'
    WHEN 'TAREARURAL' THEN 'TareaRural'
    WHEN 'TAREA_RURAL' THEN 'TareaRural'
    ELSE NULL END;
  IF tabla_destino IS NULL THEN RETURN NEW; END IF;
  EXECUTE format('SELECT "id" FROM %I WHERE "id" = $1 FOR KEY SHARE', tabla_destino)
    INTO encontrado USING recurso_id;
  IF encontrado IS NULL THEN
    RAISE EXCEPTION 'El recurso % (%) ya no existe. Revisá el destino antes de guardar.', recurso_tipo, recurso_id
      USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "asignacion_recurso_validar_destino" BEFORE INSERT OR UPDATE ON "AsignacionRecurso"
  FOR EACH ROW EXECUTE FUNCTION "proteger_recurso_importacion"();
CREATE TRIGGER "asignacion_permiso_validar_destino" BEFORE INSERT OR UPDATE ON "AsignacionPermiso"
  FOR EACH ROW EXECUTE FUNCTION "proteger_recurso_importacion"();
CREATE TRIGGER "actividad_miembro_validar_destino" BEFORE INSERT OR UPDATE ON "ActividadMiembro"
  FOR EACH ROW EXECUTE FUNCTION "proteger_recurso_importacion"();
CREATE TRIGGER "evidencia_validar_destino" BEFORE INSERT OR UPDATE ON "Evidencia"
  FOR EACH ROW EXECUTE FUNCTION "proteger_recurso_importacion"();

COMMIT;
