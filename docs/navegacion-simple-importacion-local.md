# Navegación simple e importación dentro de cada sección

## Cambios compartidos

- En las páginas de la aplicación, la barra breve muestra Volver, Importar Excel o CSV (cuando corresponde) y Ayuda.
- Primeros pasos, la guía de la sección y los accesos generales de carga se reúnen dentro de Ayuda. No aparecen tres bloques antes del contenido.
- No se eliminan formularios, guías ni permisos. Las funciones avanzadas siguen disponibles sin mostrarlas todas de entrada.
- Cada sección con un destino soportado puede descargar su plantilla Excel/CSV y abrir el importador en la misma página. También puede usar una planilla propia.
- Las plantillas reutilizan el mismo catálogo y generador que el centro general; no hay un segundo mecanismo de escritura. Los importadores conservan validaciones, cupos, confirmación e idempotencia.
- En gastos/mantenimientos de maquinaria se elige el equipo. No se supone el destino de toda una hoja.
- Los históricos y actuales de siembras usan un único acceso para el owner; los miembros conservan sus accesos habituales.

## Siembras y campañas

La ruta de consulta de siembras tenía un decorador GET sobrante en el método de importación. Nest registraba dos consultas GET para la misma ruta y la primera trataba de importar un cuerpo inexistente. Por eso la campaña podía mostrar registros, pero la pantalla de Siembras parecía vacía.

Se elimina el decorador incorrecto. Una prueba HTTP local verifica que GET /siembras consulta el listado y POST /siembras/importar invoca exclusivamente la importación. Las consultas siguen aisladas por organización y, para miembros, por campos asignados.

La pantalla distingue un error de carga de una lista vacía y ofrece reintentar. No pide limpiar filtros cuando falló la consulta. Las siembras históricas y actuales se muestran juntas por defecto.

Desde una campaña, Ver siembras abre el listado con un filtro explícito y el botón Ver todas las siembras. Las cachés de campaña/siembras se identifican por organización. Se corrige además la visualización de fechas para no restar un día por la zona horaria argentina.

## Alcance y validación

Esto simplifica la estructura compartida de todas las páginas de la aplicación; no reemplaza una evaluación de cada formulario individual con usuarios reales. Los ajustes específicos de esta entrega se concentran en siembras, campañas e importación local.

No requiere migraciones ni modifica datos existentes. Desplegar backend y frontend: el arreglo de la ruta está en el backend.

Se verifican pruebas de rutas HTTP, consulta de siembras con campañas, permisos por campos, catálogo de importaciones por sección, builds y recorrido de Chrome con API simulada. La prueba de navegador importa siembras mixtas, verifica que aparecen sin recargar, abre el listado desde una campaña e importa finanzas desde Finanzas.
