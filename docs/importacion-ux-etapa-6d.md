# Etapa 6D — trabajos y costos vinculados

Implementada en el centro existente, sin un segundo lector ni un segundo flujo de confirmación. Con 6C, el catálogo alcanza 29 tipos de importación. Las nuevas cargas son exclusivas del owner y mantienen autenticación, organización, protección de demos, auditoría e idempotencia.

## Trabajos del equipo

Datos: miembro activo existente, título, tipo y recurso de destino, fecha de inicio, estado y prioridad. Descripción, fecha estimada de finalización y observación inicial son opcionales. Los recursos incluyen campos, lotes, siembras, campañas y maquinarias existentes, separados por tipo aunque coincidan su nombre o ID.

- PENDIENTE: crea un trabajo activo y respeta el cupo de trabajos del plan Free.
- COMPLETADA: requiere fecha real de finalización no anterior al inicio ni futura. Los históricos cerrados no consumen cupo activo.
- No importa estados intermedios por suposición, no crea miembros y no confirma recursos ajenos.
- Reutiliza las validaciones del servicio de actividades. Habilita Tareas al responsable, como la creación manual, y conserva la observación inicial si se informó.
- No envía notificaciones masivas por una migración histórica.

Ruta: `POST /api/importaciones/operaciones/trabajos`.

## Costos estimados

Ruta: `POST /api/importaciones/operaciones/costos-estimados`. Conserva el requisito de Pro efectivo de la carga manual; una empresa con ese acceso puede utilizarla. La importación no habilita funcionalidades pagas en Free.

Exige destino productivo válido, rubro, descripción, monto y fecha. Cantidad, unidad, costo unitario y superficie son opcionales. Se reutiliza la resolución de contexto productivo existente. Una maquinaria sin vínculo productivo suficiente se rechaza como en el flujo manual.

Importa presupuestos en ARS con hasta dos decimales, sin conversión de moneda ni repartos automáticos. No genera egresos reales. Rechaza costos ya existentes o repetidos.

## Costos reales

Ruta: `POST /api/importaciones/operaciones/costos-reales`. También exige Pro efectivo y un trabajo completado de la organización, incluso si el trabajo está archivado. Hereda su contexto productivo.

Se puede elegir un egreso existente explícitamente o crear uno nuevo:

1. Si se elige uno existente, debe ser EGRESO en ARS, tener el mismo monto y día, no estar vinculado a otro costo y no pertenecer a un destino incompatible. No modifica su monto ni genera otro egreso. Pasa a gestionarse como costo productivo y, si no tenía destino, recibe el del trabajo. Este cambio se explica antes de confirmar.
2. Sin selección, busca egresos similares del mismo día, importe, concepto normalizado y contexto compatible. Si encuentra uno, bloquea para que se elija expresamente; no lo enlaza ni lo duplica automáticamente.
3. Si no hay coincidencia, crea un egreso y un costo real vinculados en la misma transacción.

Conviene revisar primero la hoja de Finanzas si contiene esos mismos egresos y luego vincularlos desde costos reales. Las coincidencias ambiguas se corrigen o excluyen antes de confirmar. No se debe importar el mismo gasto como dos operaciones independientes.

## Trazabilidad y validación

Cada grupo confirma o revierte íntegramente ante un error y conserva su clave idempotente, origen e historial. La reversión genérica queda bloqueada cuando hay escrituras auxiliares, reasignaciones o dependencias; no fuerza borrados de movimientos contables ni permisos.

Pruebas de contratos, relaciones tipadas, permisos, cupos activos frente a históricos, Pro, duplicados por día, egresos ajenos/incompatibles, reutilización de egresos y creación de presupuestos sin movimientos. No se cambiaron planes, dependencias, esquema ni datos de producción.

6C y 6D quedan terminadas. Las etapas posteriores del plan son 7 (incorporación y uso cotidiano) y 8 (validación integral).
