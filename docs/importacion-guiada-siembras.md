# Importación guiada y corrección de siembras

## Problemas revisados

La pantalla anterior mostraba todas las columnas, herramientas y advertencias a la vez. Los problemas de relaciones se repetían en cada fila sin una acción inmediata para resolverlos. En siembras, un archivo con varias campañas de un mismo lote intentaba entrar como varias siembras activas, operación que el backend rechaza correctamente.

También se detectó un error de lectura de CSV: el contenido UTF-8 entregado como bytes al lector podía deformar encabezados como `Campaña` y valores como `Maíz`. Se decodifica ahora el texto antes de leerlo: UTF-8, CSV antiguos Windows-1252 y UTF-16 con BOM. Se conservan los ceros iniciales y no se ejecutan fórmulas. XLSX mantiene su recorrido y validaciones anteriores.

## Recorrido simplificado

1. Elegir archivo y hoja. Se sugieren los encabezados y se dejan las opciones de formato en segundo plano; si hay varias hojas, se muestran para elegir.
2. Ver el resumen de registros listos, pendientes y excluidos.
3. Resolver solamente los datos pendientes. Cada cultivo/campaña/lote ambiguo o ausente aparece una vez por grupo, indicando cuántas filas afecta. La elección se aplica a todo ese grupo.
4. Revisar la vista previa y confirmar explícitamente.

Las columnas opcionales, los filtros completos, la selección para correcciones masivas, los mapeos manuales y las reglas extensas siguen disponibles en desplegables. La tabla muestra diez filas por página en modo compacto y conserva las exclusiones, descarga de pendientes y edición individual. La previsualización básica prioriza los datos indispensables. Esto se reutiliza también en los importadores compartidos y en los pilotos de animales/maquinarias.

## Siembras actuales y anteriores

El mismo diálogo permite elegir **Siembras en curso** o, para el owner, **Siembras anteriores (cosechadas o perdidas)** sin volver a subir el archivo.

- En curso: una por lote. Se avisa antes de confirmar si el archivo repite el lote o si ya existe una siembra activa.
- Anteriores: requieren estado COSECHADA o PERDIDA. Se reconoce la columna de estado si existe; si falta, el usuario puede completar un estado común o corregir las filas que sean distintas.
- La fecha antigua no convierte automáticamente una siembra en cosechada.
- Si el archivo mezcla históricas y actuales, se revisan/excluyen los grupos necesarios antes de confirmar cada carga. No se crean varias siembras activas en el mismo lote ni se cierran registros existentes.
- El modo elegido se conserva en el estado del borrador y de la confirmación. La recuperación conserva la clave y el payload originales; durante una confirmación incierta no se puede cambiar de modo.

## Cultivos y campañas

Un cultivo realmente ambiguo necesita una selección, pero se resuelve una sola vez para todas sus filas. Repetir el mismo ID en una respuesta no lo convierte en dos cultivos diferentes. No se fusionan registros distintos ni se elimina información del catálogo.

Las campañas existentes se reconocen con variantes equivalentes de sus años, como `2025/2026`, `2025-2026` o `2025/26`. Si dos campañas distintas coinciden, se debe elegir una; no se adivina por fecha o nombre.

Cuando falta un cultivo o campaña, el owner puede prepararlo desde el grupo pendiente con el formulario existente. La campaña exige revisar su fecha inicial y la creación requiere confirmación propia. Se conserva aunque se cancele la importación, como ya sucedía en la preparación de catálogos. Si no se necesita asociar campaña, se ofrece **Importar sin campaña**, nunca se descarta el dato silenciosamente.

La carga de destinos se distingue de un registro inexistente: mientras se consulta no se sugieren creaciones por falta de respuesta. Un fallo de consulta permite reintentar sin perder la planilla.

## Validación

- Pruebas de CSV UTF-8/Windows-1252 con tildes, ñ y caravanas con ceros.
- Agrupación de cultivos ambiguos y campañas faltantes, años equivalentes, exclusiones e identificación por ID.
- Reglas de una siembra activa por lote y ausencia de conversión automática a histórica.
- Contratos contra los DTOs existentes, sin nuevos endpoints de escritura ni migraciones.
- Prueba de Chrome con API totalmente simulada: dos siembras del mismo lote, cultivo ambiguo y campaña ausente; selección única de cultivo, cambio explícito a históricas, estado confirmado, creación confirmada de campaña e importación de las dos filas con IDs y estado correctos.
- Pruebas frontend, backend, lint y build. No se modificaron datos de producción ni las condiciones Free/Pro/Empresa.
