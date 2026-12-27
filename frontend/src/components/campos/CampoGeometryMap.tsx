import { useEffect, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polygon,
  Polyline,
  Tooltip,
  GeoJSON,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { Check, Pencil, Undo2, X } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import { circleMarker } from 'leaflet';
import {
  geometryPositions,
  geometryHectares,
  polygonFromVertices,
  MAX_GEOMETRY_POINTS,
  type CampoGeometry,
  type Position,
} from '../../lib/campoGeometry';

interface Props {
  geometry: CampoGeometry | null;
  reference?: { latitud: number; longitud: number } | null;
  center?: { lat: number; lng: number; zoom: number };
  onGeometryChange?: (geometry: CampoGeometry | null) => void;
  onPointChange?: (lat: number, lng: number) => void;
  onUseArea?: (hectares: number) => void;
  onDrawingChange?: (drawing: boolean) => void;
}

function PositionMap({
  geometry,
  reference,
  center,
}: Pick<Props, 'geometry' | 'reference' | 'center'>) {
  const map = useMap();
  const lat = reference?.latitud,
    lng = reference?.longitud;
  const centerLat = center?.lat,
    centerLng = center?.lng,
    centerZoom = center?.zoom;
  useEffect(() => {
    map.invalidateSize();
    if (geometry && geometry.type !== 'Point') {
      map.fitBounds(
        geometryPositions(geometry).map(([lng, lat]): [number, number] => [
          lat,
          lng,
        ]),
        { padding: [24, 24], maxZoom: 17 },
      );
    } else if (lat !== undefined && lng !== undefined)
      map.setView([lat, lng], 14);
    else if (geometry?.type === 'Point')
      map.setView([geometry.coordinates[1], geometry.coordinates[0]], 14);
    else if (
      centerLat !== undefined &&
      centerLng !== undefined &&
      centerZoom !== undefined
    )
      map.setView([centerLat, centerLng], centerZoom);
  }, [map, geometry, lat, lng, centerLat, centerLng, centerZoom]);
  return null;
}

function MapClick({
  drawing,
  onVertex,
  onPointChange,
}: {
  drawing: boolean;
  onVertex: (point: Position) => void;
  onPointChange?: Props['onPointChange'];
}) {
  const map = useMapEvents({
    click: (event) => {
      if (drawing) onVertex([event.latlng.lng, event.latlng.lat]);
      else onPointChange?.(event.latlng.lat, event.latlng.lng);
    },
  });
  useEffect(() => {
    if (drawing) map.doubleClickZoom.disable();
    else map.doubleClickZoom.enable();
    return () => {
      map.doubleClickZoom.enable();
    };
  }, [drawing, map]);
  return null;
}

export default function CampoGeometryMap({
  geometry,
  reference,
  center = { lat: -34, lng: -63, zoom: 4 },
  onGeometryChange,
  onPointChange,
  onUseArea,
  onDrawingChange,
}: Props) {
  const [drawing, setDrawing] = useState(false);
  const [vertices, setVertices] = useState<Position[]>([]);
  const [error, setError] = useState('');
  useEffect(
    () => () => {
      onDrawingChange?.(false);
    },
    [onDrawingChange],
  );
  const hectares = geometry ? geometryHectares(geometry) : 0;
  const positions = vertices.map(([lng, lat]): [number, number] => [lat, lng]);
  const finish = () => {
    try {
      const polygon = polygonFromVertices(vertices);
      onGeometryChange?.(polygon);
      setDrawing(false);
      onDrawingChange?.(false);
      setVertices([]);
      setError('');
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Revisá los puntos del contorno.',
      );
    }
  };
  return (
    <div className="space-y-3">
      {onGeometryChange && (
        <div className="flex flex-wrap gap-2">
          {!drawing ? (
            <button
              type="button"
              onClick={() => {
                setDrawing(true);
                onDrawingChange?.(true);
                setVertices([]);
                setError('');
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-700"
            >
              <Pencil size={16} aria-hidden="true" />
              {geometry?.type && geometry.type !== 'Point'
                ? 'Volver a dibujar'
                : 'Dibujar contorno'}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={finish}
                disabled={vertices.length < 3}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Check size={16} aria-hidden="true" />
                Usar este contorno
              </button>
              <button
                type="button"
                disabled={!vertices.length}
                onClick={() => {
                  setVertices((points) => points.slice(0, -1));
                  setError('');
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 disabled:opacity-50"
              >
                <Undo2 size={15} aria-hidden="true" />
                Deshacer
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawing(false);
                  onDrawingChange?.(false);
                  setVertices([]);
                  setError('');
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-600"
              >
                <X size={15} aria-hidden="true" />
                Cancelar dibujo
              </button>
            </>
          )}
        </div>
      )}
      {drawing && (
        <p
          className="rounded-lg bg-emerald-50 p-3 text-sm leading-relaxed text-emerald-800"
          role="status"
        >
          Tocá o hacé clic en cada esquina del campo, siguiendo el borde. Llevás{' '}
          {vertices.length} puntos. Al terminar, elegí “Usar este contorno”.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div
        className="isolate overflow-hidden rounded-xl border border-gray-200"
        style={{ height: 280 }}
        aria-label={
          drawing ? 'Mapa para dibujar el contorno del campo' : 'Mapa del campo'
        }
      >
        <MapContainer
          center={[center.lat, center.lng]}
          zoom={center.zoom}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom={false}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          <PositionMap
            geometry={drawing ? null : geometry}
            reference={drawing ? undefined : reference}
            center={drawing ? undefined : center}
          />
          <MapClick
            drawing={drawing}
            onPointChange={onPointChange}
            onVertex={(point) => {
              if (vertices.length >= MAX_GEOMETRY_POINTS - 1) {
                setError('El contorno admite hasta 999 puntos.');
                return;
              }
              if (vertices.at(-1)?.join(',') !== point.join(','))
                setVertices((points) => [...points, point]);
              setError('');
            }}
          />
          {!drawing && geometry && (
            <GeoJSON
              key={JSON.stringify(geometry)}
              data={geometry}
              pointToLayer={(_feature, latlng) =>
                circleMarker(latlng, { radius: 7, color: '#047857' })
              }
              style={{ color: '#047857', weight: 3, fillOpacity: 0.2 }}
            />
          )}
          {!drawing && reference && (
            <CircleMarker
              center={[reference.latitud, reference.longitud]}
              radius={6}
              pathOptions={{
                color: '#065f46',
                fillColor: '#34d399',
                fillOpacity: 1,
              }}
            >
              <Tooltip>Punto de referencia del campo</Tooltip>
            </CircleMarker>
          )}
          {drawing && positions.length >= 3 && (
            <Polygon
              positions={positions}
              pathOptions={{ color: '#047857', fillOpacity: 0.18 }}
            />
          )}
          {drawing && positions.length === 2 && (
            <Polyline
              positions={positions}
              pathOptions={{ color: '#047857' }}
            />
          )}
          {drawing &&
            positions.map((point, index) => (
              <CircleMarker
                key={index}
                center={point}
                radius={5}
                pathOptions={{
                  color: '#065f46',
                  fillColor: '#fff',
                  fillOpacity: 1,
                }}
              >
                <Tooltip>Punto {index + 1}</Tooltip>
              </CircleMarker>
            ))}
        </MapContainer>
      </div>
      {!drawing && hectares > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          <span>
            Superficie estimada:{' '}
            <strong>
              {hectares.toLocaleString('es-AR', { maximumFractionDigits: 2 })}{' '}
              ha
            </strong>
          </span>
          {onUseArea && hectares >= 0.1 && (
            <button
              type="button"
              onClick={() => onUseArea(hectares)}
              className="min-h-11 rounded-lg border border-emerald-300 px-3 py-2 text-xs font-bold"
            >
              Usar esta superficie
            </button>
          )}
        </div>
      )}
      <p className="text-xs leading-relaxed text-gray-500">
        {onGeometryChange
          ? 'El contorno se guarda al crear el campo. La superficie calculada es aproximada; podés conservar tus hectáreas registradas.'
          : 'Contorno de referencia del establecimiento. La superficie del dibujo es aproximada.'}
      </p>
    </div>
  );
}
