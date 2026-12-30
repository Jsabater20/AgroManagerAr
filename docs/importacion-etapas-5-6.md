# Centro guiado de importación y plantillas

## Acceso

Menú del establecimiento → Importar mis planillas.
Ruta: /org/:orgId/importaciones.
No mezcla datos de diferentes establecimientos.

## Camino del cliente

1. Elegir qué información quiere cargar.
2. Revisar las dependencias. Los enlaces permiten preparar los registros existentes en el orden correcto.
3. Descargar una plantilla Excel o CSV, o preparar su planilla con esos encabezados.
4. Reemplazar la fila ficticia de ejemplo y confirmar que los destinos están preparados.
5. Ir a la sección indicada y elegir el botón de importación nombrado en la guía.
6. Cargar el archivo, corregir correspondencias, revisar las filas y confirmar.
7. Leer el resumen del importador.

El centro no escribe datos ni inicia importaciones por descargar una plantilla. El backend de cada módulo sigue siendo la autoridad sobre permisos y límites.

## Plantillas

Hay 17 tipos de carga, correspondientes a los importadores ya conectados.
Excel incluye una primera hoja Datos y una segunda hoja Ayuda que no se importa.
CSV incluye únicamente encabezados y la fila ficticia; las instrucciones se muestran en el centro.
Los formatos se generan localmente con la librería gratuita que ya utiliza el proyecto.
Los ejemplos de relaciones (campo, lote, cultivo, insumo) deben reemplazarse por nombres reales. Donde corresponde, el destino se elige en el asistente.
No se cargan datos nuevos al servidor ni se cambian esquemas o suscripciones.

## Accesos

Owners ven el catálogo completo. Miembros ven únicamente módulos activos. Si no puede verificarse el acceso se muestra un error sin ofrecer destinos.
Tareas rurales conserva su interfaz exclusiva del owner. La guía explica cuándo pedir al owner que prepare una dependencia a la que el miembro no tiene acceso.
Free, Pro y Empresa utilizan los mismos importadores y sus límites existentes.

## Alcance del cierre

Etapa 5: navegación central y orientación común; los importadores específicos existentes conservan sus correspondencias y validaciones.
Etapa 6: plantillas descargables y explicaciones por módulo.
La revisión integral final corresponde a la etapa 7. La advertencia existente sobre chunks grandes no se aborda aquí.
