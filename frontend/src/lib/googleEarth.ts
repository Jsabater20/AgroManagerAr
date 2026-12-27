export interface Coordinates { latitud: number; longitud: number }

function finiteCoordinate(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function getCoordinates(latitud: unknown, longitud: unknown): Coordinates | null {
  const lat = finiteCoordinate(latitud);
  const lng = finiteCoordinate(longitud);
  if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { latitud: lat, longitud: lng };
}

export function parseCoordinatePair(text: string): Coordinates | null {
  const parts = text.trim().replace(/−/g, '-').split(/[\s,;]+/);
  if (parts.length !== 2 || parts.some((part) => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(part))) return null;
  return getCoordinates(parts[0], parts[1]);
}

export function googleEarthUrl(coordinates: Coordinates): string {
  const valid = getCoordinates(coordinates.latitud, coordinates.longitud);
  if (!valid) throw new Error('La ubicación del campo no es válida.');
  return `https://earth.google.com/web/search/${encodeURIComponent(`${valid.latitud}, ${valid.longitud}`)}`;
}

function escapeXml(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]!);
}

export function createCampoKml(campo: {
  nombre: string;
  ubicacion?: string | null;
  hectareas: number;
  latitud?: unknown;
  longitud?: unknown;
}): string {
  const coordinates = getCoordinates(campo.latitud, campo.longitud);
  if (!coordinates) throw new Error('Guardá una ubicación válida antes de descargar el KML.');
  const name = escapeXml(campo.nombre);
  const description = escapeXml([campo.ubicacion, 'Marcador de ubicación de AgroManager. No representa los límites del campo.'].filter(Boolean).join('\n'));
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${name}</name>
    <Placemark>
      <name>${name}</name>
      <description>${description}</description>
      <LookAt><longitude>${coordinates.longitud}</longitude><latitude>${coordinates.latitud}</latitude><range>6000</range><tilt>0</tilt><heading>0</heading></LookAt>
      <ExtendedData><Data name="hectareas"><value>${escapeXml(String(campo.hectareas))}</value></Data></ExtendedData>
      <Point><altitudeMode>clampToGround</altitudeMode><coordinates>${coordinates.longitud},${coordinates.latitud},0</coordinates></Point>
    </Placemark>
  </Document>
</kml>\n`;
}

export function campoKmlFilename(nombre: string): string {
  const slug = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  return `${slug || 'campo'}-agromanager.kml`;
}
