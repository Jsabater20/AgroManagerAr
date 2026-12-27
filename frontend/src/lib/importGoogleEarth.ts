import { Unzip, UnzipInflate, strFromU8 } from 'fflate';
import {
  isCampoGeometry,
  type CampoGeometry,
  type Position,
} from './campoGeometry';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
export interface EarthFeature {
  id: string;
  name: string;
  geometry: CampoGeometry;
}

const descendants = (element: Element | Document, name: string) =>
  Array.from(element.getElementsByTagNameNS('*', name));
function coordinateList(element: Element): Position[] {
  const raw = descendants(element, 'coordinates')[0]?.textContent?.trim();
  if (!raw)
    throw new Error('El archivo contiene una geometría sin coordenadas.');
  const positions = raw.split(/\s+/).map((tuple) => {
    const values = tuple.split(',');
    if (
      values.length < 2 ||
      values.length > 3 ||
      values.some((value) => !value.trim() || !Number.isFinite(Number(value)))
    )
      throw new Error('El archivo contiene coordenadas inválidas.');
    return [Number(values[0]), Number(values[1])] as Position;
  });
  return positions;
}

export function parseEarthKml(xml: string): EarthFeature[] {
  if (new TextEncoder().encode(xml).length > MAX_FILE_BYTES)
    throw new Error('El KML descomprimido supera el límite de 5 MB.');
  if (/<!DOCTYPE|<!ENTITY/i.test(xml))
    throw new Error(
      'Este archivo utiliza declaraciones XML no admitidas. Exportá el campo como KML desde Google Earth.',
    );
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (
    descendants(document, 'parsererror').length ||
    document.documentElement.localName !== 'kml'
  )
    throw new Error(
      'No pudimos leer el archivo KML. Volvé a exportarlo desde Google Earth.',
    );
  const placemarks = descendants(document, 'Placemark');
  if (placemarks.length > 200)
    throw new Error(
      'El archivo tiene demasiados elementos. Exportá únicamente el campo que querés cargar.',
    );
  const features: EarthFeature[] = [];
  for (const [index, placemark] of placemarks.entries()) {
    const polygons = descendants(placemark, 'Polygon').map((polygon) => {
      const boundaries = Array.from(polygon.children).filter(
        (child) =>
          child.localName === 'outerBoundaryIs' ||
          child.localName === 'innerBoundaryIs',
      );
      const outer = boundaries.filter(
        (child) => child.localName === 'outerBoundaryIs',
      );
      if (outer.length !== 1)
        throw new Error('Hay un contorno sin límite exterior válido.');
      return [
        ...outer,
        ...boundaries.filter((child) => child.localName === 'innerBoundaryIs'),
      ].map((boundary) => {
        const ring = coordinateList(boundary);
        if (
          ring.length &&
          (ring[0][0] !== ring[ring.length - 1][0] ||
            ring[0][1] !== ring[ring.length - 1][1])
        )
          ring.push([...ring[0]]);
        return ring;
      });
    });
    const name =
      Array.from(placemark.children)
        .find((child) => child.localName === 'name')
        ?.textContent?.trim()
        .slice(0, 120) || `Elemento ${index + 1}`;
    const pointElement = !polygons.length
      ? descendants(placemark, 'Point')[0]
      : undefined;
    const point = pointElement ? coordinateList(pointElement) : undefined;
    if (point && point.length !== 1)
      throw new Error(`“${name}” no contiene un marcador válido.`);
    const geometry: CampoGeometry | undefined =
      polygons.length > 1
        ? { type: 'MultiPolygon', coordinates: polygons }
        : polygons.length === 1
          ? { type: 'Polygon', coordinates: polygons[0] }
          : point
            ? { type: 'Point', coordinates: point[0] }
            : undefined;
    if (!geometry) continue;
    if (!isCampoGeometry(geometry))
      throw new Error(
        `“${name}” tiene coordenadas inválidas o supera los 1000 vértices. Revisá el contorno en Google Earth.`,
      );
    features.push({ id: `earth-${index}`, name, geometry });
  }
  if (!features.length)
    throw new Error(
      'No encontramos puntos ni polígonos. Exportá un marcador o el contorno del campo, no un enlace de Google Earth.',
    );
  return features;
}

function extractKml(bytes: Uint8Array): string {
  const files: { name: string; chunks: Uint8Array[] }[] = [];
  let failure: Error | undefined;
  let entries = 0;
  let extracted = 0;
  const unzip = new Unzip((entry) => {
    if (++entries > 100) {
      failure = new Error(
        'El KMZ contiene demasiados archivos. Exportá solo el campo.',
      );
      return;
    }
    if (!/\.kml$/i.test(entry.name)) return;
    if (
      entry.originalSize !== undefined &&
      entry.originalSize > MAX_FILE_BYTES
    ) {
      failure = new Error('El KML dentro del KMZ supera los 5 MB.');
      return;
    }
    const file = { name: entry.name, chunks: [] as Uint8Array[] };
    files.push(file);
    entry.ondata = (error, chunk) => {
      if (error) {
        failure = new Error('El archivo KMZ está dañado.');
        return;
      }
      extracted += chunk.length;
      if (extracted > MAX_FILE_BYTES) {
        failure = new Error('Los KML dentro del KMZ superan los 5 MB.');
        entry.terminate();
        return;
      }
      file.chunks.push(chunk.slice());
    };
    entry.start();
  });
  unzip.register(UnzipInflate);
  try {
    for (let offset = 0; offset < bytes.length; offset += 1024) {
      unzip.push(
        bytes.subarray(offset, offset + 1024),
        offset + 1024 >= bytes.length,
      );
      if (failure) throw failure;
    }
  } catch (error) {
    throw (
      failure ??
      (error instanceof Error ? error : new Error('No pudimos abrir el KMZ.'))
    );
  }
  const main =
    files.find((file) => file.name.toLowerCase() === 'doc.kml') ??
    (files.length === 1 ? files[0] : undefined);
  if (!main)
    throw new Error(
      'El KMZ debe contener un doc.kml principal o un único archivo KML.',
    );
  const buffer = new Uint8Array(
    main.chunks.reduce((sum, chunk) => sum + chunk.length, 0),
  );
  let offset = 0;
  for (const chunk of main.chunks) {
    buffer.set(chunk, offset);
    offset += chunk.length;
  }
  return strFromU8(buffer);
}

export async function readEarthFile(file: File): Promise<EarthFeature[]> {
  if (!/\.(kml|kmz)$/i.test(file.name))
    throw new Error(
      'Elegí un archivo .kml o .kmz exportado desde Google Earth.',
    );
  if (!file.size || file.size > MAX_FILE_BYTES)
    throw new Error(
      'El archivo debe tener contenido y pesar como máximo 5 MB.',
    );
  const bytes = new Uint8Array(await file.arrayBuffer());
  return parseEarthKml(
    /\.kmz$/i.test(file.name)
      ? extractKml(bytes)
      : new TextDecoder('utf-8', { fatal: true }).decode(bytes),
  );
}
