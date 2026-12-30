# Etapa 3 — Correcciones y pendientes

Pilotos: Animales y Maquinarias. Se reutilizan lectura, mapeo y endpoints de la etapa 2.

## Uso

- Completar vacíos, reemplazar un valor exacto o aplicar un valor a todas las filas incluidas.
- Editar cada celda individualmente, aun cuando esa columna no estuviera en el archivo.
- Vaciar opcionales explícitamente sin agregar ceros o valores ficticios.
- Recorrer todas las filas en páginas de 25 y excluir las que no se quieren importar.
- El botón Incluir solo filas válidas excluye las filas con errores sin borrarlas.
- El botón final confirma exclusivamente las filas incluidas. Si aún hay errores en ellas, la confirmación está bloqueada.
- Descargar pendientes en XLSX con los valores corregidos, fila original y motivo. En animales incluye el lote elegido.
- Después de importar las filas válidas, las excluidas siguen disponibles para descargar. Las filas ya importadas no reaparecen como pendientes al actualizar el listado.
- Para probar cuáles pendientes ya están corregidas, volver a incluirlas o usar Revisar todas otra vez antes de confirmar.

Los cambios de correspondencias descartan correcciones de la vista. Cambiar archivo, hoja o encabezado reinicia las correcciones y selecciones.
La vista informa cuántos registros tienen opcionales vacíos, sin bloquearlos.

## Límites de alcance

No hay borradores persistentes, autoguardado ni nuevas tablas. Al cerrar se pierden las correcciones no descargadas.
La edición no modifica el archivo original ni la base. Solo la confirmación final llama a los servicios existentes, que revalidan permisos, relaciones, duplicados y límites.
No se actualizan registros existentes por similitud de nombre. La nueva política de coincidencias pertenece a la etapa 4.
Las celdas con fórmulas pueden reemplazarse por valores escritos y verificados por el usuario; sus resultados guardados no se toman automáticamente.
No se cambiaron campos obligatorios, planes, variables de entorno ni producción.
