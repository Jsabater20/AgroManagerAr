# Etapa 4 — revisión masiva y cupos anticipados

El editor compartido permite filtrar todas las filas, errores/relaciones pendientes, listas o excluidas. Conserva los índices originales al paginar los filtros. Seleccionar para edición es independiente de incluir para importación.

Se pueden seleccionar individualmente filas o todas las filtradas y aplicar el valor de la columna elegida solo a las seleccionadas e incluidas. Las excluidas no se modifican por esta acción. Se mantienen las operaciones anteriores por vacíos, valor coincidente y todas las incluidas, así como la descarga de pendientes.

La revisión distingue registros listos, opcionales pendientes, obligatorios faltantes, relaciones pendientes, posibles duplicados, errores de formato, datos incompatibles y límites de plan. Los filtros conservan los índices originales. Los errores se resuelven sin descartar otros registros; no se inventan valores para que una fila pase la validación.

El endpoint autenticado `POST /api/importaciones/cupo` consulta el plan efectivo y los conteos actuales sin crear registros. Aplica los límites existentes y los de cosechas por cultivo/cuadro. Comprueba organización, módulo y acceso al campo de esos destinos. También respeta el máximo técnico de cada carga. Los grupos enviados deben cubrir exactamente la cantidad solicitada, sin destinos repetidos.

El editor muestra la capacidad disponible y permite filtrar los grupos que exceden cupos. No elige arbitrariamente qué filas descartar. La confirmación consulta nuevamente el cupo antes de enviar la escritura. Los reintentos de respuesta incierta conservan la confirmación original y no se bloquean por el cupo ya consumido por una operación que pudo haberse completado.

Estos conteos son una fotografía anticipada, no una reserva. Los controles finales de cada servicio siguen siendo la autoridad ante permisos revocados, duplicados o cambios simultáneos. La persistencia de pendientes y recuperación de sesiones corresponde a la etapa 5.
