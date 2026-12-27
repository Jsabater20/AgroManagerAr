import { geometryCenter, isCampoGeometry, signedRingArea, type Position } from './campoGeometry';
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
  geometria?: unknown;
}): string {
  const geometry = isCampoGeometry(campo.geometria) ? campo.geometria : undefined;
  if (campo.geometria && !geometry) throw new Error('El contorno del campo no es válido.');
  const coordinates = getCoordinates(campo.latitud, campo.longitud) ?? (geometry ? geometryCenter(geometry) : null);
  if (!coordinates) throw new Error('Guardá una ubicación válida antes de descargar el KML.');
  const name = escapeXml(campo.nombre);
  const hasBoundary = geometry && geometry.type !== 'Point';
  const description = escapeXml([campo.ubicacion, hasBoundary ? 'Contorno de referencia de AgroManager. La superficie es aproximada.' : 'Marcador de ubicación de AgroManager. No representa los límites del campo.'].filter(Boolean).join('\n'));
  const polygonXml = (rings: Position[][]) => `<Polygon><altitudeMode>clampToGround</altitudeMode>${rings.map((ring, index) => {
    const oriented = (signedRingArea(ring) > 0) === (index === 0) ? ring : [...ring].reverse();
    const tag = index === 0 ? 'outerBoundaryIs' : 'innerBoundaryIs';
    return `<${tag}><LinearRing><coordinates>${oriented.map(([lng, lat]) => `${lng},${lat},0`).join(' ')}</coordinates></LinearRing></${tag}>`;
  }).join('')}</Polygon>`;
  const shape = geometry?.type === 'Polygon' ? polygonXml(geometry.coordinates)
    : geometry?.type === 'MultiPolygon' ? `<MultiGeometry>${geometry.coordinates.map(polygonXml).join('')}</MultiGeometry>`
    : `<Point><altitudeMode>clampToGround</altitudeMode><coordinates>${coordinates.longitud},${coordinates.latitud},0</coordinates></Point>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${name}</name>
    <Placemark>
      <name>${name}</name>
      <description>${description}</description>
      <LookAt><longitude>${coordinates.longitud}</longitude><latitude>${coordinates.latitud}</latitude><range>6000</range><tilt>0</tilt><heading>0</heading></LookAt>
      <ExtendedData><Data name="hectareas"><value>${escapeXml(String(campo.hectareas))}</value></Data></ExtendedData>
      ${shape}
    </Placemark>
  </Document>
</kml>\n`;
}

export function campoKmlFilename(nombre: string): string {
  const slug = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  return `${slug || 'campo'}-agromanager.kml`;
}

export function downloadCampoKml(campo: Parameters<typeof createCampoKml>[0]) {
  const url = URL.createObjectURL(new Blob([createCampoKml(campo)], { type: 'application/vnd.google-earth.kml+xml;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = campoKmlFilename(campo.nombre);
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
