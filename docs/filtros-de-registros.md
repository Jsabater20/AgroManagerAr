# Búsqueda en los listados

Los buscadores están sobre cada listado, con un contador de coincidencias y un botón para limpiar el texto. Admiten varias palabras, números de registro, texto sin tildes y diferencias de mayúsculas. Las fechas pueden buscarse como `dd/mm/aaaa` o por año.

Para buscar un número de registro exacto, escribir `#33`, por ejemplo. En animales y campañas ese número también se muestra junto al nombre.

## Secciones

- Ganadería: un buscador al comienzo encuentra animales por nombre, número, especie, categoría y rodeo. También busca rodeos por nombre, número, estado y ubicación. La búsqueda de animales usa la ubicación del rodeo cuando está disponible.
- Campañas: nombre, número, temporada y los campos, lotes y cultivos de sus siembras. Al desplegar una campaña, se acotan las siembras cuando la coincidencia corresponde a ellas.
- Campos y ficha del campo: nombre, número, ubicación, propietario y lotes; en la ficha se buscan los lotes del campo.
- Siembras e historial del lote: cultivo, número, campo, lote, campaña, estado y fecha.
- Insumos, tipos de cultivo, maquinarias, tareas y movimientos financieros: identificación y los datos propios disponibles en cada lista. Maquinaria admite patente, marca y modelo; los movimientos admiten concepto, fecha e importe.
- Frutihorticultura, ordeñes, galpones avícolas y cuadros yerbateros: nombres, números y relaciones disponibles (campo, lote, animal, especie, variedad o responsable, según la sección).
- Historial de cálculos y lluvias registradas: identificación, fecha y contexto disponible.

Los filtros de estado, tipo y campo existentes se conservan y se combinan con el texto. En las listas paginadas, cambiar o limpiar la búsqueda vuelve a la primera página y filtra todos los registros cargados, antes de paginar. Los resúmenes productivos y económicos generales conservan su alcance; el contador del buscador indica el alcance de la lista filtrada.

El número es la identificación del registro en AgroManager o un número escrito en su nombre. No se agregó un campo de caravana ni se inventaron relaciones con campos cuando los registros no las tienen. Las búsquedas operan sobre los datos que la cuenta ya puede consultar, sin cambios a permisos, guardado ni eliminación.

## Archivos

- `frontend/src/lib/recordSearch.ts`: búsqueda por propiedades explícitas, relaciones y fechas.
- `frontend/src/components/ui/RecordSearch.tsx`: entrada accesible, contador, limpieza y mensaje sin coincidencias.
- `frontend/scripts/record-search.test.mjs`: validación de texto, relaciones, fechas, números y búsqueda antes de paginar.
- Las guías de las secciones incluyen el tema **Encontrar un registro**.

Verificar con `node --test scripts/record-search.test.mjs scripts/ux-helpers.test.mjs` desde frontend y compilar con `npm.cmd run build`. Esta mejora requiere publicar el frontend; no necesita una migración de base de datos.
