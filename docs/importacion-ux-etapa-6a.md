# Etapa 6A — estructura agrícola e históricos

Se incorporan cuatro tipos al centro de importación: campos, lotes agrícolas, campañas y siembras históricas. Son cargas del owner, con Excel/CSV, revisión de columnas, correcciones, exclusiones, cupos, borradores locales, confirmación idempotente e historial. El catálogo pasa a 21 tipos de carga.

## Datos y dependencias

- Campos: nombre y hectáreas, mínimo 0,1. Ubicación, provincia, localidad y propietario son opcionales. Se reutiliza CamposService para respetar sus validaciones y el hito de primer campo de referidos, después de confirmar la transacción.
- Lotes agrícolas: campo existente, nombre y hectáreas. Los nombres se controlan dentro de su campo. Se conserva el límite Free actual por organización; no se cambia a otro criterio comercial.
- Campañas: nombre y fecha de inicio; finalización y descripción opcionales. La finalización no puede preceder al inicio. No crea siembras ni movimientos económicos.
- Siembras históricas: lote, tipo de cultivo existente, fecha y estado explícito COSECHADA o PERDIDA. Campaña, densidad y observaciones son opcionales. Se admiten varios años del mismo lote y no se reemplazan ni se cierran las siembras actuales.

Orden propuesto: campos → lotes; campañas cuando correspondan → siembras actuales o históricas → cosechas/aplicaciones. Los tipos de cultivo siguen siendo un catálogo compartido: se seleccionan existentes o se preparan con confirmación, no se crean masivamente por inferencia.

## Seguridad e integridad

Los endpoints POST están bajo `/api/importaciones/agricultura/`: `campos`, `lotes`, `campanias` y `siembras-historicas`. Requieren autenticación, contexto de organización, permiso de owner, protección de demo y clave de confirmación. No hay cambios de esquema ni migraciones.

Las escrituras usan ImportRequestsService y su transacción coordinada por organización. Se detectan nombres repetidos en estructura/campañas. En históricos se rechaza repetir lote + tipo de cultivo + fecha, tanto dentro del archivo como contra datos existentes, sin sobrescribir. También se rechazan fechas futuras, estados activos y campañas de otro establecimiento o fuera del período correspondiente.

Se mantienen los cupos actuales: los históricos cuentan como siembras para el plan Free. La consulta anticipada usa esos mismos límites. Un lote o campaña desconocidos deben prepararse primero, nunca se inventan superficies, fechas o resultados.

El historial reconoce los nuevos modelos. Para lotes, la pertenencia se verifica a través de Campo. La reversión sigue comprobando cambios posteriores, relaciones físicas y referencias lógicas; no se promete poder revertir cargas con dependencias posteriores.

## Alcance

Importar una siembra con estado COSECHADA no inventa toneladas ni crea una cosecha. Los datos de rendimiento se importan después como cosechas agrícolas. Tampoco se generan ingresos, gastos o aplicaciones automáticamente.

Este bloque completa 6A, no toda la etapa 6. Continúan 6B (registros ganaderos), 6C (lluvias y otros operativos) y 6D (trabajos y costos vinculados), cada uno con validaciones y efectos propios.

Se corrigió además el identificador del catálogo frutihortícola para que coincida con su contrato de importación, y se agregó una prueba que recorre todos los destinos visibles.
