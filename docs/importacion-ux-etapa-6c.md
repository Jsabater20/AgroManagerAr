# Etapa 6C — lluvias medidas

Implementada en el centro de importaciones con el asistente compartido de Excel y CSV: reconocimiento de encabezados, correspondencias editables, revisión de relaciones, corrección/exclusión de filas, borradores, consulta de cupos y confirmación explícita. No necesita migraciones ni servicios externos nuevos.

## Datos y reglas

- Campo existente, fecha y milímetros obligatorios. Lote agrícola y observaciones opcionales.
- El lote debe pertenecer al campo y al establecimiento actual. Los nombres ambiguos se resuelven con una selección explícita, nunca creando un destino por suposición.
- Solo mediciones reales: no se mezclan con el pronóstico ni con la lluvia estimada para una ciudad.
- Cero significa que se midió y no llovió; una medición desconocida debe corregirse o excluirse, no convertirse en cero.
- Se rechazan fechas futuras, mediciones fuera de los valores admitidos y duplicados por campo/lote/día, tanto del archivo como ya existentes.

## Seguridad e integración

`POST /api/importaciones/operaciones/lluvias` exige autenticación, organización, permiso de owner, acceso a Clima y protección de escritura de demos. Conserva los planes actuales, sin crear límites comerciales nuevos para lluvias.

Se reutiliza `ClimaService.crearPrecipitacion` dentro de la transacción del grupo. Conserva sus validaciones y el historial propio de precipitaciones. La confirmación usa la infraestructura existente de idempotencia e historial de importaciones. Un reintento idéntico no vuelve a insertar registros; un error revierte el grupo entero.

La reversión genérica no fuerza eliminaciones cuando existen escrituras auxiliares o dependencias: puede quedar bloqueada para proteger el historial de precipitaciones.

## Comprobaciones

Pruebas de preparación de filas, destinos por campo, lluvia cero frente a valor ausente, rechazo de fechas futuras y duplicados, permisos y uso de la transacción compartida. No se realizaron escrituras en producción.
