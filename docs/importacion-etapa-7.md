# Revisión final de importación

## Correcciones de cierre

- Lectura compartida de planillas para los diez asistentes: se conservan valores numéricos reales de Excel en lugar de importes formateados como texto.
- Las fechas de Excel y los textos DD/MM/AAAA se convierten a ISO. Se rechazan fechas imposibles.
- El límite de 500 filas produce un error explícito; ningún importador recorta un archivo sin avisar.
- La lectura CSV conserva los campos textuales. En Ganadería se conservan caravanas textuales con ceros iniciales.
- Al intentar cargar otro archivo se descartan las filas previas para no confirmar por accidente una planilla vieja.
- Finanzas comprueba duplicados existentes incluyendo campo y siembra normalizados.
- Tambo comprueba animal, día y turno contra registros existentes.
- Avícola comprueba duplicados diarios aunque la hora almacenada sea distinta.
- La comparación de caravanas existentes ignora mayúsculas y minúsculas.
- La importación de maquinaria valida organización y asignación del campo cuando el archivo incluye campoId.

## Validación automatizada

- npm run test:ux en frontend: catálogo, permisos visibles, guías, plantillas XLSX/CSV, caravanas, fechas, números y límite de filas.
- npm test -- --runInBand en backend: suite completa, incluyendo regresiones de duplicados en Finanzas, Tambo y Avícola.
- npm run build en backend y frontend.
- prisma validate: consistencia del esquema. No escribe en la base.

Los mensajes de Resend no disponible que aparecen en algunos tests corresponden a escenarios de fallo simulados por las pruebas, no a envíos reales.

## Comprobaciones de despliegue

Se agregaron pruebas HTTP locales con las rutas y ValidationPipe reales; los guards y servicios se sustituyen por dobles de prueba, sin conectarse a Neon. Comprueban las firmas, los identificadores de cosecha, el rechazo de columnas no admitidas y el máximo de filas.
Las pruebas de PlanService comprueban el cupo exacto Free, rechazo del exceso y plan efectivo Pro para los seis límites batch.
Las transacciones de importación cuentan con un timeout explícito de 60 segundos, en lugar del valor predeterminado de 5 segundos. Esto evita cortes prematuros de lotes grandes sin eliminar el rollback.
El cupo batch de galpones cuenta todos los galpones, igual que la carga manual.

La validación local no equivale a una prueba de escritura contra Railway/Neon. No se utilizaron cuentas ni bases de producción para ejecutar estas pruebas.
Antes de publicar, comprobar que el despliegue aplique la migración add_animal_caravana y regenere Prisma Client.
En develop, usar una organización de pruebas: descargar plantilla, reemplazar ejemplos, importar, verificar el listado y reintentar el mismo archivo para comprobar duplicados.
Probar un usuario Free al borde de sus cupos, un owner Pro, una empresa y un miembro con acceso limitado; intentar también una relación ajena a la organización.
Probar ambos temas y revisar el resumen antes de confirmar una carga real.

No se hicieron commits, merges ni despliegues. La advertencia de Vite sobre chunks grandes se resolvió posteriormente; ver bundle-frontend.md.
