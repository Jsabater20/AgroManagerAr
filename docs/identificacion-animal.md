# Identificación del animal: nombre o caravana

## Regla

Cada animal debe tener al menos uno de estos datos: nombre o caravana. Puede tener ambos. Un animal nuevo sin caravana se registra con un nombre provisorio elegido por el cliente, sin crear un número de caravana ficticio ni un indicador adicional obligatorio.

- Solo caravana: el nombre se guarda vacío (null), no se copia ni se inventa un nombre.
- Solo nombre: puede ser provisorio hasta que el animal reciba una caravana.
- Ambos: se muestra primero la caravana y después el nombre.
- Ninguno, o ambos en blanco: el alta o la fila de importación se rechaza.

## Aplicación

La regla se aplica en el formulario web, el formulario móvil, la validación del backend y cada fila de importación. El importador permite dejar nombre o caravana sin columna, pero exige que la fila conserve uno de los dos. Las caravanas se mantienen como texto, conservan ceros iniciales y las nuevas escrituras normalizan espacios y mayúsculas.

Cuando hay caravana, se comprueban duplicados dentro de la planilla y en el establecimiento. En altas y ediciones también se verifica que no pertenezca a otro animal. La restricción única existente por establecimiento se conserva. Los nombres iguales con caravanas distintas no obligan a confirmar coincidencias de nombre; los nombres provisorios repetidos sin caravana siguen requiriendo revisión en la importación.

Las pantallas, selectores de equipo y tambo, búsqueda, notificaciones, vista consolidada de empresas y reportes identifican animales sin nombre mediante su caravana. Los reportes Excel/PDF incluyen la caravana por separado.

## Agregar la caravana más adelante

En Ganadería web, cada fila incorpora **Editar identificación**. En el detalle móvil está **Editar identificación / agregar caravana**. La edición usa el mismo ID y conserva pesajes, preñeces, lote, ordeñes y otras relaciones. No se crea otro animal.

Se puede borrar uno de los datos si se conserva el otro. El servidor valida el resultado combinado con el registro existente, no solo los campos enviados en un PATCH; no permite borrar el último identificador.

## Compatibilidad y despliegue

La migración `20261230020000_optional_animal_name` permite nombre nulo y agrega una restricción de nombre o caravana. La restricción es NOT VALID para no bloquear la migración por posibles filas antiguas incompletas; sí se aplica a nuevas altas y modificaciones y evita que dos cambios parciales concurrentes dejen ambos identificadores vacíos. No reescribe ni borra animales existentes. Un registro antiguo incompleto deberá identificarse antes de guardarlo de nuevo.

Ejecutar las migraciones pendientes mediante `npx prisma migrate deploy` y generar el cliente con `npx prisma generate` en el despliegue correspondiente. No se aplicaron migraciones sobre producción durante este cambio.

Las importaciones confirmadas mantienen sus snapshots históricos; si se modifica después la identificación de un animal importado, su reversión se bloquea como cualquier otro cambio posterior, preservando la edición.

## Verificación

Pruebas de DTOs, filas importadas, creación con cualquiera de los dos datos, edición parcial, limpieza del último identificador, duplicados, normalización, etiquetas y conservación del ID. Helpers de backend, web y móvil se contrastan con los mismos casos. La validación de migración se revisa en código y debe comprobarse funcionalmente en staging; no se ejecuta contra datos productivos.
