export type Position = [number, number]; // GeoJSON: longitud, latitud.
export type CampoGeometry =
  | { type: 'Point'; coordinates: Position }
  | { type: 'Polygon'; coordinates: Position[][] }
  | { type: 'MultiPolygon'; coordinates: Position[][][] };
export const MAX_GEOMETRY_POINTS = 1000;

export function isPosition(value: unknown): value is Position {
  if (!Array.isArray(value) || value.length !== 2) return false;
  const [longitude, latitude] = value as unknown[];
  return (
    typeof longitude === 'number' &&
    typeof latitude === 'number' &&
    Number.isFinite(longitude) &&
    Number.isFinite(latitude) &&
    Math.abs(longitude) <= 180 &&
    Math.abs(latitude) <= 90
  );
}

export function signedRingArea(ring: Position[]): number {
  return (
    ring
      .slice(0, -1)
      .reduce(
        (sum, point, index) =>
          sum + point[0] * ring[index + 1][1] - ring[index + 1][0] * point[1],
        0,
      ) / 2
  );
}

export function isCampoGeometry(value: unknown): value is CampoGeometry {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  if (Object.keys(obj).some((key) => key !== 'type' && key !== 'coordinates'))
    return false;
  if (obj.type === 'Point') return isPosition(obj.coordinates);
  if (obj.type !== 'Polygon' && obj.type !== 'MultiPolygon') return false;
  const polygons = obj.type === 'Polygon' ? [obj.coordinates] : obj.coordinates;
  if (!Array.isArray(polygons) || !polygons.length || polygons.length > 32)
    return false;
  let points = 0;
  for (const polygon of polygons) {
    if (!Array.isArray(polygon) || !polygon.length || polygon.length > 32)
      return false;
    for (const ring of polygon) {
      if (
        !Array.isArray(ring) ||
        ring.length < 4 ||
        ring.length > MAX_GEOMETRY_POINTS
      )
        return false;
      points += ring.length;
      if (points > MAX_GEOMETRY_POINTS || !ring.every(isPosition)) return false;
      if (
        ring[0][0] !== ring[ring.length - 1][0] ||
        ring[0][1] !== ring[ring.length - 1][1]
      )
        return false;
      if (
        new Set(ring.slice(0, -1).map((point) => point.join(','))).size < 3 ||
        Math.abs(signedRingArea(ring)) < 1e-12
      )
        return false;
    }
  }
  return true;
}

export function geometryPositions(geometry: CampoGeometry): Position[] {
  if (geometry.type === 'Point') return [geometry.coordinates];
  return geometry.type === 'Polygon'
    ? geometry.coordinates.flat()
    : geometry.coordinates.flat(2);
}

export function geometryCenter(geometry: CampoGeometry): {
  latitud: number;
  longitud: number;
} {
  const points = geometryPositions(geometry);
  const longitudes = points.map((point) => point[0]);
  const latitudes = points.map((point) => point[1]);
  return {
    latitud: (Math.min(...latitudes) + Math.max(...latitudes)) / 2,
    longitud: (Math.min(...longitudes) + Math.max(...longitudes)) / 2,
  };
}

function ringSquareMeters(ring: Position[]): number {
  const radians = Math.PI / 180;
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const next = ring[(i + 1) % (ring.length - 1)];
    const previous = ring[(i + ring.length - 2) % (ring.length - 1)];
    sum += (next[0] - previous[0]) * radians * Math.sin(ring[i][1] * radians);
  }
  return Math.abs((sum * 6371008.8 ** 2) / 2);
}

export function geometryHectares(geometry: CampoGeometry): number {
  if (geometry.type === 'Point') return 0;
  const polygons =
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return (
    polygons.reduce(
      (total, rings) =>
        total +
        Math.max(
          0,
          ringSquareMeters(rings[0]) -
            rings
              .slice(1)
              .reduce((holes, ring) => holes + ringSquareMeters(ring), 0),
        ),
      0,
    ) / 10000
  );
}

export function polygonFromVertices(vertices: Position[]): CampoGeometry {
  const ring = [...vertices, vertices[0]];
  const geometry = { type: 'Polygon' as const, coordinates: [ring] };
  if (!isCampoGeometry(geometry))
    throw new Error(
      'Marcá al menos tres puntos distintos que formen una superficie.',
    );
  const cross = (a: Position, b: Position, c: Position) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 2; j < vertices.length; j++) {
      if (i === 0 && j === vertices.length - 1) continue;
      const a = ring[i],
        b = ring[i + 1],
        c = ring[j],
        d = ring[j + 1];
      if (
        cross(a, b, c) * cross(a, b, d) <= 0 &&
        cross(c, d, a) * cross(c, d, b) <= 0 &&
        Math.max(Math.min(a[0], b[0]), Math.min(c[0], d[0])) <=
          Math.min(Math.max(a[0], b[0]), Math.max(c[0], d[0])) &&
        Math.max(Math.min(a[1], b[1]), Math.min(c[1], d[1])) <=
          Math.min(Math.max(a[1], b[1]), Math.max(c[1], d[1]))
      )
        throw new Error(
          'Los lados del contorno se cruzan. Deshacé el último punto y volvé a marcarlo.',
        );
    }
  }
  return geometry;
}
