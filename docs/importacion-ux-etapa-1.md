# Importación y experiencia de usuario — Etapa 1

## Alcance

Esta etapa unifica las instrucciones y las validaciones actuales. No cambia los planes, no amplía relaciones de la base, no convierte unidades y no agrega importación de históricos agrícolas. No requiere migraciones ni modifica registros existentes.

## Reglas conservadas

- Excel XLSX y CSV propios; las plantillas son opcionales. Se elige una hoja, la fila de encabezados y el formato numérico del archivo. Los encabezados se pueden relacionar manualmente.
- Un archivo y una hoja por operación. Hasta 10 MB y 500 filas preparadas. Galpones avícolas tiene un límite de 100 registros por confirmación, establecido también en su DTO; las filas restantes se pueden excluir y descargar.
- El formato regional seleccionado interpreta el archivo. La edición manual utiliza números sin miles y punto decimal; las fechas admiten DD/MM/AAAA o AAAA-MM-DD.
- Cada animal necesita nombre o caravana, no ambos. Un nombre provisorio permite registrar animales sin caravana. No se generan identificaciones ficticias ni se pierden voluntariamente ceros iniciales.
- Las relaciones desconocidas o ambiguas no se crean automáticamente. La preparación de destinos requiere confirmación y permisos del owner.
- Una celda vacía no prueba una medición de cero. No se cambian los valores históricos ni el esquema para reinterpretarlos.
- En registros avícolas, el contrato actual persiste huevos, mortandad y alimento omitidos como cero. El asistente avisa al detectar estas ausencias en las filas incluidas y recomienda excluir/descargar las de información desconocida. Cambiar esa persistencia requiere una decisión posterior y revisar reportes.
- Las siembras importadas quedan en curso. Solo se admite una por lote en la carga y no puede existir otra en curso. La fecha antigua no las convierte en cosechadas. No usar este recorrido para migrar varias campañas históricas del mismo lote.
- Insumos y aplicaciones no crean movimientos de stock ni gastos. Gastos de maquinaria no generan automáticamente movimientos adicionales en Finanzas.

## Permisos y planes

- La organización y la membresía activa se validan en el backend. Una clave de confirmación anterior no evita la revisión de permisos vigentes.
- Se conservan las autorizaciones por módulo y las comprobaciones de campos asignados de cada importador. No se incorpora una nueva política de permisos por recurso en esta etapa.
- El listado de maquinarias sigue teniendo visibilidad por módulo dentro de la organización. No debe prometerse un filtro individual por maquinaria: esa política y su aplicación consistente a listado, detalle, edición e importación se revisarán antes de ampliarla.
- Free, Pro y Empresa conservan sus condiciones. Pro efectivo reconoce suscripción paga o beneficio activo dentro de su vigencia. Un beneficio vencido no invalida una suscripción Pro.
- Los límites técnicos no reemplazan cupos comerciales. Se conserva el alcance actual por organización, incluido el conteo de lotes Free.
- El servicio de importación de maquinaria comprueba el cupo dentro de su transacción de escritura tanto con confirmación coordinada como sin clave. El control previo del controlador se conserva.

## Bienvenida

Las hectáreas del campo son obligatorias y deben ser al menos 0,1. Si se agrega un lote con nombre, su superficie también debe ser al menos 0,1. La bienvenida ya no presenta esa superficie como opcional ni envía cero por omisión. El recorrido completo de bienvenida y la creación atómica campo/lotes corresponden a la etapa de incorporación; no se presentan como resueltos aquí.

## Verificación

- Pruebas frontend de contratos, límites técnicos, advertencias, ayuda y conservación de datos opcionales.
- Pruebas backend de identidad animal, permisos revocados, separación de organizaciones, campos asignados, cupos y plan efectivo.
- Builds de frontend y backend sin acceso a producción.

La vista anticipada de cupos comerciales corresponde a la etapa 4. Múltiples archivos/hojas, dependencias y borradores corresponden a las etapas 2 a 5. Esta etapa no afirma resolver esas funcionalidades.
