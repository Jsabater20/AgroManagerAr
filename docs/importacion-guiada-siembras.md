# Importación guiada y corrección de siembras

## Problemas revisados

La pantalla anterior mostraba todas las columnas, herramientas y advertencias a la vez. Los problemas de relaciones se repetían en cada fila sin una acción inmediata para resolverlos. En siembras, un archivo con varias campañas de un mismo lote intentaba entrar como varias siembras activas, operación que el backend rechaza correctamente.

También se detectó un error de lectura de CSV: el contenido UTF-8 entregado como bytes al lector podía deformar encabezados como `Campaña` y valores como `Maíz`. Se decodifica ahora el texto antes de leerlo: UTF-8, CSV antiguos Windows-1252 y UTF-16 con BOM. Se conservan los ceros iniciales y no se ejecutan fórmulas. XLSX mantiene su recorrido y validaciones anteriores.

## Recorrido simplificado

1. Elegir archivo y hoja. Se sugieren los encabezados y se dejan las opciones de formato en segundo plano; si hay varias hojas, se muestran para elegir.
2. Ver el resumen de registros listos, pendientes y excluidos.
3. Resolver solamente los datos pendientes. Cada cultivo/campaña/lote ambiguo o ausente aparece una vez por grupo, indicando cuántas filas afecta. La elección se aplica a todo ese grupo.
4. Abrir la vista previa si se necesita revisar o editar, y confirmar explícitamente.

Las columnas opcionales, los filtros completos, la selección para correcciones masivas, los mapeos manuales y las reglas extensas siguen disponibles en desplegables. La tabla muestra diez filas por página en modo compacto y conserva las exclusiones, descarga de pendientes y edición individual. La previsualización básica prioriza los datos indispensables. Esto se reutiliza también en los importadores compartidos y en los pilotos de animales/maquinarias.

## Siembras actuales y anteriores

Para el owner, el mismo diálogo **Importar siembras** recibe registros actuales y anteriores juntos. El resumen, los pendientes y el botón de confirmar son lo principal; el mapeo y las asignaciones masivas quedan en **Más opciones**, y la tabla en **Ver registros**.

- En curso: una por lote. Se avisa antes de confirmar si el archivo repite el lote o si ya existe una siembra activa.
- Se reconoce `Sembrada` como EN_CURSO, `Cosechada` como COSECHADA y `Perdida` como PERDIDA. Si falta el estado, se solicita una elección para el grupo pendiente; no se inventa.
- La fecha antigua no convierte automáticamente una siembra en cosechada.
- El archivo puede mezclar varias históricas y una actual del mismo lote. No se crean varias siembras activas en el mismo lote ni se cierran registros existentes. Los miembros conservan el recorrido de siembras en curso con sus permisos habituales; los históricos requieren owner.
- El modo elegido se conserva en el estado del borrador y de la confirmación. La recuperación conserva la clave y el payload originales; durante una confirmación incierta no se puede cambiar de modo.

## Cultivos y campañas

Un cultivo realmente ambiguo necesita una selección, pero se resuelve una sola vez para todas sus filas. Repetir el mismo ID en una respuesta no lo convierte en dos cultivos diferentes. No se fusionan registros distintos ni se elimina información del catálogo.

Las campañas existentes se reconocen con variantes equivalentes de sus años, como `2025/2026`, `2025-2026` o `2025/26`. Si dos campañas distintas coinciden, se debe elegir una; no se adivina por fecha o nombre.

Cuando falta un cultivo o campaña, el owner puede prepararlo desde el grupo pendiente con el formulario existente. La campaña exige revisar su fecha inicial y la creación requiere confirmación propia. Se conserva aunque se cancele la importación, como ya sucedía en la preparación de catálogos. Si no se necesita asociar campaña, se ofrece **Importar sin campaña**, nunca se descarta el dato silenciosamente.

La carga de destinos se distingue de un registro inexistente: mientras se consulta no se sugieren creaciones por falta de respuesta. Un fallo de consulta permite reintentar sin perder la planilla.

Si las fechas quedan fuera del período de una campaña, se agrupan las filas afectadas. El owner Pro puede **Ampliar fechas para incluirlas**, con confirmación explícita; se conserva el cambio aunque cancele la importación. El endpoint amplía desde el período vigente dentro de una transacción, nunca lo reduce ni cierra una campaña abierta. También se puede elegir explícitamente importar esas filas sin campaña. No se saltea la validación de fechas ni se elimina una asociación silenciosamente.

El plan Free no consulta el catálogo de campañas Pro para importar siembras. Si el archivo trae una campaña, se informa el requisito del plan y se puede elegir importar sin esa asociación. Se mantienen los cupos y permisos vigentes.

## Finanzas y otros registros

La importación financiera acepta ingresos y egresos de años anteriores sin limitarse al año actual; conserva las fechas y requiere concepto, monto positivo y categoría válida. Reconoce variantes como Gasto e Insumos y solicita ayuda con categorías desconocidas. No convierte monedas: este recorrido utiliza ARS. Para miembros, el campo asignado sigue siendo obligatorio. Se conservan validaciones de duplicados, acceso e idempotencia. Los demás destinos continúan usando el importador compartido y sus contratos específicos.

## Validación

- Pruebas de CSV UTF-8/Windows-1252 con tildes, ñ y caravanas con ceros.
- Agrupación de cultivos ambiguos y campañas faltantes, años equivalentes, exclusiones e identificación por ID.
- Reglas de una siembra activa por lote y ausencia de conversión automática a histórica.
- Contratos contra los DTOs, estados mixtos, rechazo de varias siembras activas, campañas antiguas y ampliación atómica de períodos. Nuevo endpoint `POST /campanias/:id/ampliar-periodo`, protegido por plan Pro y owner; sin migraciones.
- Prueba de Chrome con API totalmente simulada: dos siembras del mismo lote (Cosechada y Sembrada), cultivo ambiguo y período de campaña incorrecto; selección única de cultivo, ampliación confirmada e importación con IDs y estados correctos. También ingresos y gastos de 2010 y 2018, vista compacta y permisos.
- Pruebas frontend, backend, lint y build. No se modificaron datos de producción ni las condiciones Free/Pro/Empresa.

Desplegar backend y frontend juntos: la interfaz utiliza los estados mixtos y el endpoint de ampliación de fechas.
