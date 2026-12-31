# Etapa 3 — relaciones y dependencias entre archivos

El centro calcula un orden de preparación por tipo de registro: siembras antes de cosechas y aplicaciones; insumos antes de aplicaciones; galpones antes de producción; cultivos/cuadros antes de cosechas; maquinarias antes de historiales. Los animales se sugieren antes de ordeñes individuales, sin bloquear ordeñes generales.

El plan conserva la selección del usuario y las confirmaciones realizadas. No ejecuta escrituras automáticamente ni asume que las relaciones ya están resueltas porque una hoja anterior fue confirmada.

Antes de revisar columnas se pueden preparar campos y lotes mediante el componente existente, con autorización del owner y confirmación explícita. Luego se actualizan los destinos sin abandonar los archivos cargados. Las coincidencias únicas y ambiguas siguen usando las validaciones de cada importador.

La planificación combina dependencias por tipo con propuestas de coincidencia por valor entre las hojas seleccionadas. No crea IDs temporales ni relaciones ambiguas: un destino pendiente debe confirmarse y luego seleccionarse usando su ID real.

## Resolución de grupos incorporada

La preparación inspecciona las columnas relacionales reconocidas por los contratos compartidos, agrupa sus valores ausentes o ambiguos e informa las filas afectadas. El usuario puede asignar un destino existente al grupo; la elección modifica una copia de la hoja y se vuelve a validar en el importador. No sobrescribe la planilla original ni modifica registros existentes.

Para siembras, el owner puede crear un tipo de cultivo o campaña con confirmación explícita, comprobación de nombres existentes y fecha de inicio cuando corresponde. Se advierte que el tipo de cultivo pertenece al catálogo compartido. Campos y lotes conservan su asistente actual.

Se analizan las hojas completas, no solamente sus muestras de tres filas. Se muestran los archivos que proponen el mismo nombre o caravana para cada grupo relacional compatible. Si hay varios candidatos, ninguno se elige automáticamente. Las coincidencias confirmadas se vuelven a consultar en el servidor; una carga parcial de una hoja padre no se interpreta como confirmación de todas sus filas.

Los destinos productivos faltantes se pueden preparar dentro de la revisión mediante los importadores existentes: animales para ordeñes individuales, galpones para producción avícola, siembras e insumos para aplicaciones, cultivos/cuadros para cosechas y maquinarias para historiales. Cada preparación usa una fila vacía, exige los datos obligatorios reales y confirmación explícita. No inventa superficies, fechas, identificaciones ni cantidades. Campos, lotes y catálogos conservan sus asistentes específicos. Los destinos se guardan como operaciones independientes; cancelar la hoja dependiente no los elimina.

No se promete ejecución desatendida de todos los archivos. La confirmación humana de cada grupo es parte de la regla de seguridad. Borradores persistentes, nuevas clases de registros e históricos agrícolas siguen perteneciendo a etapas posteriores.
