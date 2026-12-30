# Etapa 6 — Historial y reversión controlada

## Qué ve el cliente

El Centro de importaciones incorpora un historial paginado y filtrable de cargas confirmadas. Muestra sección, fecha, autor, cantidad, estado y, para las nuevas cargas que lo envían, archivo de origen, hoja, filas leídas y excluidas.

El owner ve las cargas de su establecimiento. Los miembros activos ven únicamente las propias y solo en sus módulos actualmente habilitados. El detalle de los registros creados y la autorización de reversiones se reservan al owner. Las claves de caché del panel se separan también por usuario y establecimiento.

El historial no inventa registros anteriores: las importaciones sin recibo técnico no aparecen; los recibos anteriores a esta migración siguen visibles, pero pueden carecer de cantidades, origen o reversión. Los intentos que fallaron antes de confirmar no se registran como cargas exitosas.

## Trazabilidad

- El recibo, la cantidad y la captura de los registros creados se guardan en la misma transacción que la importación.
- Se capturan los IDs realmente devueltos por Prisma, no rangos de autoincremento ni diferencias contra toda la base.
- Las cargas que utilizaban createMany se ejecutan mediante altas individuales dentro de esa misma transacción para identificar exactamente los registros; se mantiene el máximo de 500 filas y el timeout existente.
- Se conserva una copia de los campos escalares confirmados para detectar modificaciones posteriores, incluso en modelos sin updatedAt.
- Se identifica si el proceso modificó datos preexistentes, como el horómetro de una máquina.
- Archivo y hoja son referencias; no se guarda el archivo original ni el contenido de filas excluidas. Las copias de los registros importados permanecen en el recibo para la trazabilidad, aunque posteriormente se revierta la carga.
- Los conteos de origen proporcionados por el cliente deben coincidir con la cantidad efectivamente confirmada. Renombrar el archivo no cambia la identidad de un reintento ni sobrescribe el origen del recibo inicial.

## Cómo se revierte

1. El owner abre el detalle de la carga.
2. Solicita una revisión actual. Esta consulta no elimina nada.
3. Si la revisión es favorable, escribe un motivo y confirma expresamente la eliminación del número de registros indicado.
4. El servidor vuelve a validar todo dentro de una transacción. Una revisión anterior favorable no alcanza si algo cambió después.
5. Se eliminan únicamente los IDs creados por esa carga y se marca el recibo como revertido, conservando fecha, ID/nombre del responsable y motivo.

La reversión es de la carga completa; no hay borrado parcial. El registro del historial no se elimina. Si se pierde la respuesta, el panel permite reintentar exactamente la misma reversión; una ya completada devuelve su resultado sin borrar nuevamente.

Una confirmación de importación revertida no puede reenviarse para recrear datos por accidente. Al confirmar la reversión desde el panel se libera solamente su clave local de sesión, de modo que una nueva carga voluntaria pueda iniciar una confirmación diferente.

Si la reversión la hizo el owner desde otro navegador, el importador reconoce el rechazo de la confirmación antigua, libera esa clave local y exige volver a revisar/confirmar. Nunca reimporta automáticamente al recibir el rechazo.

## Bloqueos de seguridad

La reversión se bloquea si:

- No existe una captura completa y compatible de los registros creados.
- Hay registros faltantes, movidos de establecimiento o modificados después de la carga.
- Existen relaciones posteriores, aunque sus claves foráneas permitan Cascade o SetNull.
- Existen asignaciones, permisos, actividades o evidencias referenciadas lógicamente por tipo e ID.
- El proceso modificó datos que ya existían antes de importar. No se restaura automáticamente un horómetro ni otro valor previo.
- Se trata de la preparación independiente de campos/lotes, o de una carga anterior sin snapshots verificables. Se conserva su gestión manual desde la sección correspondiente.

Las dependencias se inspeccionan desde el esquema de Prisma, además de los vínculos polimórficos. La auditoría histórica permanece intacta: no es una relación operativa que deba borrarse para poder revertir.

Durante la confirmación se usa el mismo bloqueo por organización de las importaciones y bloqueos transaccionales de tablas de los registros, sus dependencias y los padres relevantes. Esto impide que una escritura manual se intercale entre la revisión final y el borrado. Los bloqueos de tablas pueden demorar brevemente escrituras de otros establecimientos en esas tablas; se limita su espera a cinco segundos. Ante conflictos o errores, no hay fallback destructivo ni cambios parciales.

La migración agrega además validación en PostgreSQL para nuevas referencias o cambios de destino en asignaciones, permisos, actividades y evidencias de animales, maquinarias, siembras, insumos y tareas. La comprobación toma un bloqueo de fila KEY SHARE: si un usuario había validado el destino antes de una reversión y su escritura quedó esperando, al continuar no podrá insertar una referencia a un registro que ya fue eliminado. No se borran ni se corrigen automáticamente referencias antiguas; actualizar otros datos sin cambiar su destino conserva el comportamiento anterior.

Los informes ya generados pueden conservar su copia histórica; esta función no reescribe informes anteriores ni elimina evidencia para forzar una reversión. Los datos operativos consultados en vivo se refrescan después de una reversión exitosa.

## Arquitectura

- `import-manifest.ts`: catálogo de módulos y captura de escrituras.
- `ImportRequestsService`: recibo y trazabilidad atómicos, recuperación de respuestas y protección ante reenvío de cargas revertidas.
- `ImportHistoryService`: autorización, consultas, evaluación de dependencias y reversión.
- `ImportHistoryController`: consultas de historial/detalle/revisión y POST explícito de reversión, con validación estricta.
- `ImportHistoryPanel`: filtros, paginación, detalle, revisión previa y confirmación en dos pasos, con estilos claros/oscuros.
- `ImportSourceDto` / `importSource.ts`: referencias de origen sin subir el archivo original.

La auditoría general admite estas operaciones con UUID: conserva la referencia en el resultado auditado sin intentar escribir un UUID en una columna entera.

## Migración y despliegue

Se agregó `20261230010000_add_import_history`, aditiva y con campos anulables, sobre la tabla creada por `20261230000000_add_import_confirmation`.

La migración agrupa los cambios de columnas y triggers en una transacción para evitar una aplicación parcial.

El despliegue debe ejecutar las migraciones pendientes con `npx prisma migrate deploy` y generar el cliente con `npx prisma generate`, usando el entorno y la base correctos. No usar reset, db push ni marcar migraciones como aplicadas sin verificarlas. No se aplicaron migraciones contra producción ni se publicaron commits o despliegues durante esta implementación.

## Verificación y prueba funcional

Incluye pruebas de captura de IDs reales, validación de origen/UUID, permisos y aislamiento entre establecimientos, dependencias FK y lógicas, cambios entre revisión y confirmación, reintentos, cargas anteriores, errores, motivo obligatorio y auditoría. Las pruebas de base usan dobles; no representan una prueba de concurrencia real en PostgreSQL.

Antes de habilitar en producción, verificar en staging después de migrar:

1. Importar dos registros de ejemplo y comprobar autor, origen y cantidad.
2. Revertir esa carga sin modificaciones ni vínculos y confirmar que desaparecen solo esos dos registros.
3. Repetir la petición y verificar que no elimina nada adicional.
4. Importar nuevamente; modificar un registro o vincularle una actividad/evidencia y comprobar el bloqueo.
5. Comprobar con un miembro que no vea cargas ajenas ni pueda revertir.

La asistencia opcional de AgroBot y el estudio de PDF/fotos permanecen fuera de esta etapa.
