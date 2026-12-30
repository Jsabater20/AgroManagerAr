# Etapa 4 — Relaciones, coincidencias y confirmación segura

## Alcance conectado

Los pilotos de Animales y Maquinarias conservan lectura flexible, edición, exclusión de filas y descarga de pendientes. Esta etapa agrega resolución explícita de relaciones y confirmaciones recuperables. No modifica por similitud registros ya existentes.

### Animales

- Reconoce nombres de lotes ganaderos activos. Una coincidencia única propone el destino existente.
- Si no hay coincidencia o hay ambigüedad, exige elegir el lote, crear uno con confirmación o dejarlo sin asignar explícitamente.
- Mantiene asignación general, por grupo y por fila. Los lotes ganaderos actuales solo admiten bovinos.
- El owner puede crear el lote desde el asistente indicando nombre, sistema, cantidad inicial y fecha de ingreso. No se inventan cantidades ni fechas.
- Las caravanas repetidas dentro del archivo o ya registradas bloquean la carga. Los nombres repetidos son coincidencias posibles: se pueden excluir filas o confirmar que representan animales nuevos distintos.

### Maquinarias

- Admite una columna Campo y resuelve sus nombres contra los campos accesibles de la organización.
- Los nombres desconocidos no se descartan silenciosamente. Se debe elegir otro campo, crear uno con confirmación o dejar la relación sin asignar.
- Las patentes repetidas bloquean la carga. Los nombres iguales requieren revisión y confirmación para crear equipos distintos; nunca actualizan un equipo existente.
- La descarga de pendientes refleja el campo elegido.

### Preparación de destinos

El Centro de importaciones incorpora un apartado para preparar campos y lotes agrícolas. El owner puede crearlos con sus datos obligatorios y confirmación explícita. Los miembros pueden usar relaciones habilitadas, pero no crear destinos desde este asistente.

La creación de una relación es una operación independiente de la importación final: se informa antes de confirmar que seguirá existiendo aunque se cancele la carga de las filas. No constituye una importación masiva de campos ni la expansión a todos los módulos, prevista para la etapa siguiente.

## Confirmación y reintentos

- El navegador genera una clave UUID por contenido confirmado. Conserva la clave para reintentos y, en sessionStorage, solamente la huella del contenido y la clave, no la planilla.
- Si no se puede confirmar la respuesta del servidor, se pausan las ediciones y se ofrece reintentar la solicitud original. No hay reenvíos automáticos en segundo plano.
- El servidor separa las claves por organización, usuario y módulo. Reutilizar una clave con otro contenido se rechaza.
- La escritura y su resultado se guardan en la misma transacción. Repetir una confirmación exitosa recupera el resultado sin insertar nuevamente ni volver a consumir cupo.
- Las confirmaciones del asistente se serializan por organización con un bloqueo transaccional de PostgreSQL. Los límites y duplicados se revalidan dentro de esa transacción.
- Los permisos de módulo se comprueban antes de recuperar una confirmación. Las relaciones nuevas exigen además ser owner. Las maquinarias solo se vinculan a campos de la organización y accesibles al miembro.
- Los endpoints anteriores siguen aceptando solicitudes sin clave para compatibilidad; esa ruta conserva su comportamiento anterior y no ofrece esta nueva garantía de reintento. Tampoco se afirma que las altas manuales antiguas participen del bloqueo del asistente.

La tabla ImportacionConfirmada es un recibo técnico para recuperar respuestas, no el historial navegable ni el sistema de reversión de la etapa 6. No se guardan los archivos originales. Cerrar sin descargar sigue descartando las correcciones pendientes de la vista.

## Base de datos y despliegue

Se agregó la migración aditiva `20261230000000_add_import_confirmation`. Crea la tabla de recibos, índices y relaciones sin borrar datos existentes.

Antes de habilitar esta versión del backend, el despliegue debe ejecutar `npx prisma migrate deploy` contra la base correcta y generar el cliente con `npx prisma generate`, como en el flujo habitual. No usar reset ni marcar la migración como aplicada sin ejecutarla.

La implementación local no aplica migraciones en producción ni publica cambios en Railway/Vercel.

## Verificación

Pruebas unitarias del recibo técnico y de su integración ganadera; pruebas HTTP de validaciones y permisos para crear relaciones; pruebas de recuperación de claves de sesión y del contrato de reintentos de ambos pilotos; suite existente y builds de backend/frontend.

Los bloqueos y el rollback se implementan mediante transacciones PostgreSQL; estas pruebas usan dobles de base de datos, no una prueba de concurrencia contra producción. Conviene realizar una prueba funcional en staging después de aplicar la migración y antes de publicar.
