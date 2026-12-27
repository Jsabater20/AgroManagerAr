# Campos y Google Earth

## Recorrido de uso

En **Campos → Nuevo campo → Ubicación** se puede:

1. Abrir **Google Earth** y subir un archivo `.kml` o `.kmz` exportado desde Earth.
2. Si el archivo tiene varios elementos, elegir el campo o marcador que se quiere usar.
3. Alternativamente, usar **Dibujar contorno** en el mapa y marcar las esquinas. Confirmar con **Usar este contorno**.
4. Revisar la vista previa. **Usar esta superficie** copia la estimación al formulario; no reemplaza automáticamente las hectáreas cargadas.
5. Continuar y crear el campo. El contorno queda guardado y puede verse o descargarse desde su ficha.

La creación también permite descargar un KML antes de guardar. Los polígonos, huecos y geometrías con varios polígonos se conservan. Los archivos con múltiples marcadores permiten seleccionar uno; no se crean establecimientos adicionales automáticamente.

## Ver y marcar en Google Earth

En la creación, el botón **Marcar en Google Earth** abre Earth en otra pestaña sin cerrar el formulario. El paso a paso desplegable explica cómo buscar el campo, agregar un marcador o polígono, exportar el KML y volver a subirlo.

En la ficha del campo:

1. **Ver ubicación en Google Earth** abre la zona del campo; este enlace no carga automáticamente el contorno.
2. Para ver el contorno, usar **Descargar contorno para Earth** y luego **Archivo → Importar archivo** en Earth.
3. Marcar o modificar los límites en Earth y exportar el proyecto como KML.
4. Volver a la ficha y elegir **Subir cambios de Google Earth**. Revisar la vista previa y confirmar con **Guardar ubicación**.

El guardado actualiza únicamente la geometría y el punto de referencia del campo mediante el endpoint de actualización existente. No cambia las hectáreas. Un marcador reemplaza un contorno por un punto; se avisa antes de guardar. Cancelar no modifica el campo. Si el servidor rechaza el guardado, se conserva la vista previa para reintentar. Los cambios de Earth no se sincronizan automáticamente.

Las instrucciones de dibujo corresponden a Earth web en computadora. AgroManager admite subir y revisar los archivos desde el navegador del celular. Referencias: [ver, marcar y exportar en Earth](https://developers.google.com/maps/documentation/earth/quickstart), [importar archivos](https://developers.google.com/maps/documentation/earth/import-data?hl=es).

## Publicación

Esta mejora requiere publicar backend y frontend. **Aplicar primero** la migración `20261227000000_add_campo_geometria` y generar Prisma Client antes de arrancar el backend actualizado:

```powershell
cd backend
npm.cmd exec -- prisma migrate deploy
npm.cmd exec -- prisma generate
npm.cmd run build
```

La migración agrega una columna JSONB opcional a Campo. Los establecimientos anteriores siguen siendo válidos sin contorno. Probar la migración en un entorno aislado antes de aplicarla a producción. Este cambio de código no ejecuta migraciones contra la base desplegada.

## Implementación y límites

- `frontend/src/lib/importGoogleEarth.ts`: lectura local de KML/KMZ. No se suben los recursos adjuntos ni se siguen enlaces externos del archivo.
- `frontend/src/lib/campoGeometry.ts` y `backend/src/campos/campo-geometry.ts`: contrato GeoJSON y validaciones compatibles en ambas capas.
- `geometria`: Point, Polygon o MultiPolygon; como máximo 1000 coordenadas por campo.
- Archivos: hasta 5 MB; KML descomprimidos acumulados dentro del KMZ: hasta 5 MB. Se usa `doc.kml` o un único KML como documento principal.
- El mapa interno usa OpenStreetMap. El acceso a Google Earth abre una pestaña externa y el intercambio se hace por KML/KMZ.
- Los contornos y superficies son referencias aproximadas. Los archivos originales, imágenes, estilos y descripciones HTML no se almacenan.

Referencias: [estructura KML y polígonos](https://developers.google.com/kml/documentation/kmlreference), [archivos KMZ](https://developers.google.com/kml/documentation/kmzarchives).
