# Etapa 2 — Lectura flexible y vista previa

## Alcance implementado

Pilotos: Animales y Maquinarias. Se conservan sus botones de acceso, endpoints, permisos y cupos existentes. El resto de los módulos conserva sus asistentes actuales.
La biblioteca SheetJS se actualizó de 0.18.5 a 0.20.3 desde la distribución oficial, con versión e integridad fijadas en package-lock.json. No se actualizaron otras dependencias.
Referencia de instalación: https://docs.sheetjs.com/docs/installation/frameworks/

## Flujo

1. Subir XLSX o CSV UTF-8.
2. Seleccionar una de las hojas disponibles. Un archivo con diferentes tipos de datos se procesa hoja por hoja; no se ejecuta una migración multisección automáticamente.
3. Revisar la fila de encabezados sugerida entre las primeras 30 filas. Puede elegirse otra fila; los títulos anteriores no se importan.
4. Elegir cómo interpretar números escritos como texto: Argentina (1.250,50) o punto decimal (1,250.50). Los números nativos de Excel mantienen su valor.
5. Pulsar Usar esta hoja y revisar columnas. Se sugieren correspondencias sin elegir entre coincidencias ambiguas.
6. Confirmar las correspondencias o elegir No importar. RP, identificación y categoría de maquinaria requieren revisión explícita.
7. Revisar la vista previa y confirmar con el botón existente. Los números de fila corresponden a la hoja original.

## Datos

- Las filas vacías se ignoran; no se recortan archivos de más de 500 registros.
- Encabezados duplicados se diferencian por letra de columna.
- Las fechas se interpretan solo cuando la columna se asigna a una fecha. Se admiten celdas fecha de Excel, AAAA-MM-DD, DD/MM/AAAA y DD-MM-AAAA.
- Un número sin formato de fecha no se asume automáticamente como un serial de Excel.
- Las identificaciones de texto y las máscaras numéricas simples de ceros conservan los ceros iniciales. No se pueden recuperar ceros que el archivo ya haya perdido.
- Las unidades desconocidas o conversiones de toneladas a kilos no se inventan. Peso se mantiene en kg y horas de maquinaria en horas.
- No se agrega ninguna identificación, fecha, peso o dato productivo faltante.
- Cambiar archivo, hoja, fila o formato descarta la vista previa y las selecciones anteriores. Cambiar las correspondencias requiere nueva confirmación.

## Controles

- Límite de archivo: 10 MB. En XLSX se inspecciona el directorio ZIP antes de parsear y se rechaza un tamaño descomprimido declarado mayor a 50 MB.
- Máximo de 30 hojas; libros con hojas de más de 100 columnas o 20.001 filas se rechazan antes de construir la vista previa.
- Se rechazan contenedores dañados, ZIP64, multipartes y archivos cifrados. No se ejecutan macros, fórmulas, HTML de celdas ni enlaces externos.
- En los pilotos, las celdas con fórmula no utilizan siquiera el resultado cacheado: si se asignan a un campo quedan señaladas y bloquean esa fila hasta reemplazarlas por valores verificados o no importar esa columna.
- Estos límites son defensivos y no equivalen a un análisis antivirus ni a aislamiento completo de memoria. No se incorporaron workers ni procesamiento de archivos en servidor.
- La lectura y preparación no hacen peticiones de escritura. Solo el botón final llama al backend actual.

## Verificación

Pruebas en scripts/flexible-import.test.mjs cubren libros multihoja, títulos, filas originales, CSV argentino, fechas, números, ceros iniciales, fórmulas, ambigüedad y límites.
La suite existente también prueba las 17 plantillas y exportaciones. Se mantiene el control de chunks de 500 kB.
No se modificó backend, esquema Prisma, variables de entorno ni base de datos. No se hicieron commits ni despliegues.

## Próximo alcance

Etapa 3: edición masiva y resolución de datos faltantes. Los campos siguen siendo los del contrato existente y no hay borradores persistentes todavía.
