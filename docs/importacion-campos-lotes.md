# Importar campos y lotes sin cargarlos uno por uno

El motor de campos y lotes ya existía en el centro general. Se agregan accesos visibles desde **Campos**: **Importar campos** e **Importar lotes**. Dentro de cada campo aparece **Importar lotes de este campo**. Se reutilizan los mismos endpoints y el mismo asistente; no hay otra implementación de carga ni cambios de base de datos.

## Planilla de campos

Cada fila necesita nombre y hectáreas. Se reconocen encabezados como `Campo`, `Nombre del campo`, `Establecimiento`, `Hectáreas`, `Ha` o `Has`. Ubicación, provincia, localidad y propietario siguen siendo opcionales.

## Planilla de lotes

Cada fila necesita el nombre del lote, sus hectáreas y un campo existente. Reconoce `Lote`, `Nombre del lote`, `Potrero` y `Parcela`, separándolos de la columna del campo padre.

Si se abre desde un campo específico y el archivo no tiene columna de campo, se preselecciona ese campo y se muestra en la vista previa. Si el archivo sí trae la columna, no se reemplaza: los destinos incorrectos o desconocidos deben corregirse antes de confirmar. También se puede completar un destino común desde el selector masivo, sin editar fila por fila.

Si todavía no existen los campos, se importan primero. Una planilla de lotes no inventa la superficie total del campo ni crea sus relaciones silenciosamente. Las columnas de superficie deben indicar hectáreas; no se convierte otra unidad por suposición.

## Detección y seguridad

El centro general mejora las sugerencias para planillas con nombre y superficie de campos o lotes. Las sugerencias no seleccionan el destino ni guardan registros automáticamente: el usuario elige, revisa y confirma. Las correspondencias siguen siendo editables y las coincidencias ambiguas requieren selección explícita.

Estos accesos respetan el permiso de owner, los cupos vigentes Free/Pro/Empresa y el límite técnico de 500 registros por confirmación. Mantienen revisión previa, exclusiones, duplicados, idempotencia e historial. Los accesos directos no agregan un nuevo sistema de borradores: para conservar una sesión entre visitas se utiliza el centro general existente.

Se verifican los encabezados habituales, la separación campo/lote, la preselección solo ante columna ausente y la reutilización del importador. No se modificaron datos de producción ni se agregaron migraciones.
