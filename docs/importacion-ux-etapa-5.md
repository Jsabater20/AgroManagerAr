# Etapa 5 — borradores y recuperación de importaciones

## Guardado local explícito

En Importar mis planillas se puede activar la conservación de la sesión en IndexedDB. Es un borrador de este navegador/dispositivo, no una copia en el servidor ni una sincronización entre equipos. Está separado por ID de usuario y establecimiento. Incluye los archivos originales, hojas, destinos seleccionados y revisiones guardadas. En equipos compartidos se recomienda eliminarlo al terminar.

La sesión se conserva automáticamente cuando está activada y se está en el listado de archivos. Dentro de cada revisión se usa **Guardar avance y volver**, que espera la confirmación del almacenamiento antes de cerrar. Conserva correspondencias, valores corregidos, exclusiones, relaciones por fila, formato y equipo de destino cuando corresponde. Cerrar una revisión sin usar ese botón advierte que los últimos cambios pueden perderse.

Las revisiones restauradas vuelven a solicitar la confirmación de columnas y coincidencias. Los destinos, roles y cupos se consultan nuevamente, no se consideran autorizados por estar en un borrador.

## Interrupciones e idempotencia

Antes de enviar la confirmación de una hoja cargada desde el centro, se conserva su UUID, payload exacto, origen y estado incierto. Si el guardado está activado pero falla, no se envía esa escritura. El usuario puede reintentar el guardado o conservar sus pendientes por descarga. Las creaciones manuales independientes de destinos siguen sus propios asistentes y no se incluyen como hojas pendientes de este borrador.

Tras recuperar una respuesta incierta se pausa la edición y se permite reintentar la misma confirmación, nunca generar automáticamente una nueva. La idempotencia existente del servidor sigue siendo la autoridad. El reintento no exige un cupo adicional para registros que el servidor pudo haber guardado ya.

Después de una respuesta confirmada se registran los resultados locales y las claves contabilizadas, junto con el estado de las hojas. Cada clave incrementa los conteos una sola vez. El historial del servidor continúa registrando cada lote confirmado con su origen y responsable; el borrador local no sustituye esa auditoría.

## Retomar pendientes

Una carga parcial conserva las excluidas. **Retomar solo los pendientes** arma un lote nuevo únicamente con esas filas, reindexa sus correcciones y asignaciones y conserva la numeración original de la planilla. Las filas ya importadas no se vuelven a incluir. El nuevo lote necesita revisión y confirmación; recibe una clave nueva porque es una operación diferente.

Los grupos independientes siguen confirmándose por separado. El error o pausa de una hoja no borra los avances de otras ni ejecuta automáticamente las dependientes.

## Retención, errores y pestañas

- Vencimiento: siete días desde el último guardado, con limpieza al abrir el almacenamiento local.
- Eliminación explícita: quita solo el borrador de la cuenta/establecimiento actual, nunca los datos importados del servidor.
- Una escritura con una revisión desactualizada se rechaza si otra pestaña modificó el borrador. La interfaz permite consultar la copia actual y elegir si retomarla.
- Falta de espacio, almacenamiento bloqueado o borrador incompatible se informan; no se muestra un guardado exitoso falso.
- Quitar un archivo elimina también sus revisiones de la sesión. No se permite quitar o cambiar de destino una hoja con confirmación incierta antes de resolverla.
- Borrar los datos del navegador, cambiar de equipo o usar navegación privada puede impedir recuperar el borrador. Se conserva la descarga de pendientes como alternativa.

No requiere migraciones, servicios externos ni cambios de planes. La aplicación móvil nativa y la sincronización de borradores entre dispositivos no forman parte de esta implementación web.
