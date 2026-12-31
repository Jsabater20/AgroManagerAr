# Importación y experiencia de usuario — Etapa 2

## Centro de archivos y hojas

La página Importar mis planillas permite agregar hasta cinco archivos Excel XLSX o CSV en una sesión local, con hasta 20 MB acumulados y 10 MB por archivo. Reutiliza la validación de contenedores del lector existente. No es un aumento de los cupos de ningún plan.

Se enumeran las hojas por archivo, se propone una fila de encabezados y se muestra una muestra de hasta tres registros. Las sugerencias de destino se calculan con los mismos campos y alias de los 17 importadores existentes, restringidas a las opciones autorizadas que muestra el centro. Nunca se confirma un destino automáticamente: el usuario lo elige.

Una hoja vacía, de ayuda o con más de 500 registros puede quedar fuera sin impedir revisar otras hojas. El asistente permite cambiar la fila de encabezados y el formato numérico por hoja. La preparación completa se repite al abrir la revisión, para aplicar esas elecciones y conservar el archivo/hoja originales en la trazabilidad.

## Confirmación y seguridad

Cada hoja se abre dentro del mismo centro con el importador existente de su módulo. Se reutilizan la revisión de columnas, correcciones, exclusiones, validación, permisos, cupos, confirmación e idempotencia. Los accesos desde las secciones individuales siguen funcionando.

Los destinos actuales se consultan al abrir cada revisión. Los errores de acceso o de red se muestran con opción de reintentar, sin enviar datos de importación. Los campos disponibles para un miembro se obtienen de su membresía cuando corresponde, sin tratarlo como owner.

Para mantenimientos y gastos de maquinaria se exige elegir explícitamente un equipo para la hoja completa. No se distribuyen filas entre equipos por una inferencia. Si una hoja mezcla equipos, debe separarse antes de confirmar.

La sesión muestra las hojas con carga confirmada y cuántos registros quedaron fuera. Esos pendientes se descargan desde el importador antes de cerrarlo. Una hoja ya confirmada no se vuelve a ejecutar desde esa tarjeta; quitar el archivo no elimina registros guardados. Los duplicados del mismo archivo se advierten al agregarlo.

## Alcance y límites

- No se suben los archivos originales ni se mandan a IA. Solo los registros revisados llegan a los endpoints existentes después de confirmar.
- No se conserva el contenido completo del libro en estado React: se guardan las referencias locales a los archivos y muestras pequeñas. La hoja se prepara de nuevo cuando se revisa.
- La sesión y las correcciones sin confirmar no son borradores persistentes. Se advierte antes de recargar/cerrar la pestaña y al cerrar una revisión con pendientes. La navegación interna no guarda el trabajo. No se promete recuperación tras recargar.
- El usuario elige el orden y cada confirmación sigue siendo de una hoja. El orden automático y las relaciones entre archivos corresponden a la etapa 3.
- No hay reconocimiento de PDF, fotos o voz, conversiones de unidades ni cambios de modelo.
- La lectura sigue siendo síncrona en el navegador, con pausas entre hojas al agregarlas. Workers y mediciones de rendimiento quedan para la etapa de validación integral.

## Pruebas

La suite `frontend/scripts/import-workspace.test.mjs` comprueba múltiples hojas y archivos, sugerencias restringidas, encabezados desplazados, aislamiento de errores por hoja, conservación de caravanas y formatos regionales, límites de sesión y conexión con los importadores existentes.
