# Etapa 5 — Asistente común y registros históricos

## Entradas conectadas

Se conservan los pilotos de Animales y Maquinarias de las etapas anteriores. El mismo recorrido de lectura flexible y revisión se extiende a:

| Sección | Importaciones |
| --- | --- |
| Insumos | Catálogo de insumos, sin cargar stock |
| Finanzas | Ingresos y egresos, con campo opcional para el owner y obligatorio para miembros |
| Tambo | Ordeñes por vaca/caravana o tanque general |
| Avícola | Galpones y registros diarios |
| Agricultura | Siembras, cosechas y aplicaciones de insumos |
| Frutihorticultura | Cultivos y cosechas |
| Yerba mate | Cuadros y cosechas |
| Tareas | Tareas rurales, inicialmente pendientes |
| Maquinarias | Historial de mantenimientos y gastos del equipo abierto |

Cada entrada existente abre el asistente común; no se agregan botones paralelos ni sistemas externos. Se reutilizan los endpoints y las reglas de negocio del módulo correspondiente.

## Recorrido del cliente

1. Seleccionar archivo Excel/CSV, hoja, encabezado y formato numérico.
2. Revisar correspondencias y las columnas que no se importarán. Los identificadores se conservan como texto cuando el formato del archivo lo permite.
3. Resolver destinos existentes por nombre. Las coincidencias ambiguas requieren intervención; no se inventan relaciones.
4. Aplicar un destino a los vacíos o a todas las filas incluidas; también es posible reemplazar un valor específico mediante la corrección masiva.
5. Corregir celdas, completar vacíos y excluir errores o duplicados sin volver a preparar toda la planilla.
6. Confirmar únicamente las filas incluidas y válidas. Descargar las pendientes con sus motivos y números de fila original.

Las relaciones elegidas se incorporan a las correcciones de la vista y a la descarga de pendientes. Las filas importadas no reaparecen como pendientes por el refresco del listado. Al cerrar el asistente se pierden las correcciones no descargadas: no hay borrador persistente en esta etapa.

## Orden de preparación

- Campo → lote → tipo de cultivo/campaña, si corresponde → siembra → cosecha o aplicación.
- Insumos antes de aplicaciones.
- Animales antes de ordeñes individuales; tanque general no exige un animal.
- Galpones antes de producción avícola.
- Campos antes de cultivos frutihortícolas o cuadros yerbateros, y estos antes de sus cosechas.
- Maquinaria antes de su historial.

El Centro de importaciones mantiene las guías, enlaces y plantillas actualizadas con nombres de destinos, sin obligar al cliente a buscar IDs internos. La creación confirmada de campos y lotes sigue disponible en el apartado de preparación de la etapa 4; otros destinos se preparan desde sus secciones o mediante su propia importación de catálogo.

## Históricos y consistencia

- Se respetan las fechas proporcionadas, incluidas fechas antiguas válidas. No se reemplazan por la fecha actual.
- No se cambia el estado de registros existentes ni se actualizan registros por similitud de nombre.
- Una siembra importada conserva el comportamiento actual de alta en curso: esta etapa no inventa su cierre histórico ni permite dos siembras en curso para el mismo lote.
- Las cosechas agrícolas no pueden ser anteriores a su siembra; las frutihortícolas tampoco pueden preceder al inicio del cultivo. Se validan períodos de campaña, fechas límite y próximo mantenimiento.
- Ordeñes se contrastan por vaca/tanque, fecha y turno; producción avícola por galpón y fecha; cosechas por destino y fecha. También se bloquean duplicados en movimientos y mantenimientos según las claves existentes de cada módulo.
- Las aplicaciones vuelven a verificar las coincidencias ya guardadas por siembra, insumo y fecha.
- Un mantenimiento histórico no reduce el horómetro actual. No se duplican movimientos de Finanzas, stock ni otras operaciones derivadas al cargar historiales.
- Los valores opcionales vacíos no se inventan. Se mantienen únicamente los valores predeterminados que ya definen los servicios existentes, como ciertos contadores avícolas.

## Confirmación, permisos y límites

Todos los nuevos asistentes envían una clave de confirmación. Los DTOs de importación heredan la validación UUID opcional para conservar compatibilidad con clientes anteriores. El resultado y la escritura se guardan en la transacción de ImportRequestsService, con el mismo bloqueo por organización de la etapa 4. Los mantenimientos y gastos separan además el recibo por maquinaria.

Si falla la respuesta, las ediciones se pausan y se puede reintentar la solicitud original. Las validaciones de acceso al módulo se ejecutan antes de recuperar recibos. Las relaciones y sus permisos se verifican al procesar una carga nueva; el servidor es la autoridad final. Los cupos Free y beneficios Pro/Empresa no se modifican. Los conteos de los módulos con cupos se consultan dentro de la transacción cuando se usa la nueva confirmación.

Los endpoints sin clave siguen disponibles con su comportamiento anterior. No se afirma que altas manuales antiguas participen del bloqueo de importación ni que se hayan probado carreras contra la base de producción.

## Arquitectura y comprobación

- `domainImport.ts`: campos, normalización, contratos de destinos y claves de duplicados, sin acceso al servidor.
- `DomainImportModal`: lectura, revisión, corrección, selección, pendientes y confirmación.
- `domain-import.api.ts`: adaptación de destinos HTTP y conteos. Los botones productivos existentes también transmiten la clave a sus APIs.
- `ImportConfirmationDto` y métodos de dominio con cliente transaccional opcional: recibos recuperables sin transacciones anidadas.
- Pruebas de contrato de los quince modos, UUID heredada, aislamiento de contexto/permisos y reintento de ordeñes históricos. Pruebas existentes y builds completos.

No requiere otra migración adicional a `20261230000000_add_import_confirmation` de la etapa 4. Esa migración debe estar aplicada antes de usar los nuevos asistentes. No se aplicaron cambios a la base de producción, ni se publicaron commits o despliegues.

El historial navegable de importaciones y la reversión permanecen para la etapa 6. La asistencia opcional de AgroBot y el análisis de PDF/fotos no se incorporan en esta etapa.
