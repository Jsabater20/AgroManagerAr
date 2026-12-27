import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigation, Loader2, MapPin, Globe2 } from 'lucide-react';
import { ubicacionApi, type Provincia, type Localidad } from '../../api/ubicacion.api';
import CoordinateFields from '../../components/campos/CoordinateFields';
import CampoGeometryMap from '../../components/campos/CampoGeometryMap';
import EarthFileImport from '../../components/campos/EarthFileImport';
import GoogleEarthGuide from '../../components/campos/GoogleEarthGuide';
import { getCoordinates, googleEarthUrl, downloadCampoKml } from '../../lib/googleEarth';
import { geometryHectares, type CampoGeometry } from '../../lib/campoGeometry';

// ── Props ─────────────────────────────────────────────────────────────────────
interface Props {
  geometria: CampoGeometry | null;
  onGeometriaChange: (geometry: CampoGeometry | null) => void;
  onUseArea: (hectares: number) => void;
  nombreCampo: string;
  onPendingChange: (pending: boolean) => void;
  provincia: string;
  setProvincia: (v: string) => void;
  localidad: string;
  setLocalidad: (v: string) => void;
  ubicacion: string;
  setUbicacion: (v: string) => void;
  latitud: number | null;
  setLatitud: (v: number | null) => void;
  longitud: number | null;
  setLongitud: (v: number | null) => void;
  gpsLoading: boolean;
  onGps: () => void;
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function UbicacionStep({
  geometria, onGeometriaChange, onUseArea, nombreCampo, onPendingChange,
  provincia, setProvincia,
  localidad, setLocalidad,
  ubicacion, setUbicacion,
  latitud, setLatitud,
  longitud, setLongitud,
  gpsLoading, onGps,
}: Props) {
  const coordinates = getCoordinates(latitud, longitud);
  const [drawing, setDrawing] = useState(false);
  const [importing, setImporting] = useState(false);
  useEffect(() => { onPendingChange(drawing || importing); return () => onPendingChange(false); }, [drawing, importing, onPendingChange]);
  const [mode, setMode] = useState<'gps' | 'mapa' | 'earth'>('mapa');
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number; zoom: number }>({
    lat: -38.5,
    lng: -63.5,
    zoom: 4,
  });

// ── Provincias (una sola carga) ─────────────────────────────────────────────
  const { data: provincias, isLoading: loadingProvincias } = useQuery<Provincia[]>({
    queryKey: ['provincias'],
    queryFn: () => ubicacionApi.getProvincias(),
    staleTime: 1000 * 60 * 60, // 1 hour
    gcTime: 1000 * 60 * 60 * 24, // 24 hours
  });

  // ── ID de la provincia seleccionada ─────────────────────────────────────────
  const provinciaId = provincias?.find((p) => p.nombre === provincia)?.id;

  // ── Localidades según provincia ─────────────────────────────────────────────
  const { data: localidades, isLoading: loadingLocalidades } = useQuery<Localidad[]>({
    queryKey: ['localidades', provinciaId],
    queryFn: () => (provinciaId ? ubicacionApi.getLocalidades(provinciaId) : Promise.resolve([])),
    enabled: !!provinciaId,
    staleTime: 1000 * 60 * 60, // 1 hour
    gcTime: 1000 * 60 * 60 * 24, // 24 hours
  });
  // ── Handlers de selección ───────────────────────────────────────────────────
  const handleProvinciaChange = (nombre: string) => {
    setProvincia(nombre);
    setLocalidad('');
    setUbicacion(nombre);
    const prov = provincias?.find((p) => p.nombre === nombre);
    if (prov) setMapCenter({ lat: prov.centroide.lat, lng: prov.centroide.lon, zoom: 7 });
  };

  const handleLocalidadChange = (nombre: string) => {
    setLocalidad(nombre);
    const loc = localidades?.find((l) => l.nombre === nombre);
    if (loc) {
      setMapCenter({ lat: loc.centroide.lat, lng: loc.centroide.lon, zoom: 13 });
      setUbicacion(`${nombre}, ${provincia}`);
    }
  };

  const handleMapClick = (lat: number, lng: number) => {
    setLatitud(lat);
    setLongitud(lng);
    if (geometria?.type === 'Point') onGeometriaChange({ type: 'Point', coordinates: [lng, lat] });
  };

  const mapa = <CampoGeometryMap key={JSON.stringify(geometria)} geometry={geometria} reference={coordinates} center={mapCenter} onGeometryChange={onGeometriaChange} onPointChange={handleMapClick} onUseArea={onUseArea} onDrawingChange={setDrawing} />;

  // ── UI ──────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-3">
      {/* Provincia */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Provincia</label>
        <select
          value={provincia}
          onChange={(e) => handleProvinciaChange(e.target.value)}
          className="input"
          disabled={loadingProvincias}
        >
          <option value="">
            {loadingProvincias ? 'Cargando provincias...' : 'Seleccioná una provincia'}
          </option>
          {provincias && provincias.map((p) => (
            <option key={p.id} value={p.nombre}>{p.nombre}</option>
          ))}
        </select>
      </div>

      {/* Localidad */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Localidad</label>
        <select
          value={localidad}
          onChange={(e) => handleLocalidadChange(e.target.value)}
          className="input"
          disabled={!provincia || loadingLocalidades}
        >
          <option value="">
            {!provincia
              ? 'Primero elegí una provincia'
              : loadingLocalidades
                ? 'Cargando localidades...'
                : 'Seleccioná una localidad'}
          </option>
          {localidades && localidades.map((l) => (
            <option key={l.id} value={l.nombre}>{l.nombre}</option>
          ))}
        </select>
      </div>

      {/* Ubicacion texto (auto-llenado, editable) */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          Descripción de ubicación
        </label>
        <input
          value={ubicacion}
          onChange={(e) => setUbicacion(e.target.value)}
          className="input"
          placeholder="Ej: Pergamino, Buenos Aires"
        />
      </div>

      {/* Elegí cómo ubicar el campo */}
      <div>
        <p className="mb-2 text-sm font-semibold text-gray-700">¿Cómo querés ubicar el campo?</p>
        <div className="mb-3 grid grid-cols-1 gap-1 rounded-lg border border-gray-200 bg-gray-50 p-1 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setMode('gps')}
            aria-pressed={mode === 'gps'}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-sm font-medium transition-all ${
              mode === 'gps' ? 'bg-white shadow-sm text-green-700' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Navigation size={14} />
            Ubicación actual
          </button>
          <button
            type="button"
            onClick={() => { setMode('mapa'); if (coordinates) setMapCenter({ lat: coordinates.latitud, lng: coordinates.longitud, zoom: 14 }); }}
            aria-pressed={mode === 'mapa'}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-sm font-medium transition-all ${
              mode === 'mapa' ? 'bg-white shadow-sm text-green-700' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <MapPin size={14} />
            Marcar en mapa
          </button>
          <button type="button" onClick={() => setMode('earth')} aria-pressed={mode === 'earth'} className={`flex-1 rounded-md px-2 py-2 text-xs font-semibold transition-all sm:text-sm ${mode === 'earth' ? 'bg-white shadow-sm text-green-700' : 'text-gray-500 hover:text-gray-700'}`}><Globe2 size={15} className="mr-1 inline" aria-hidden="true" />Google Earth</button>
        </div>

        {mode === 'earth' && <div className="space-y-4">
          <div className="space-y-3 rounded-xl border border-emerald-200 bg-white p-4 dark:border-emerald-900 dark:bg-gray-900">
            <div><h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">¿Querés marcarlo en Google Earth?</h3><p className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">Abrilo en otra pestaña, dibujá el contorno y volvé a subir el archivo. Tu formulario queda abierto acá.</p></div>
            <a href={coordinates ? googleEarthUrl(coordinates) : 'https://earth.google.com/web/'} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800">Marcar en Google Earth ↗<span className="sr-only">(abre otra pestaña)</span></a>
            <GoogleEarthGuide />
          </div>
          <EarthFileImport onSelect={onGeometriaChange} onBusyChange={setImporting} />
          <p className="text-sm text-gray-600">¿Todavía no tenés un archivo? Elegí “Dibujar contorno” y marcá las esquinas en el mapa.</p>
          {mapa}
          <details className="rounded-xl border border-gray-200 p-3"><summary className="cursor-pointer text-sm font-semibold text-gray-700">Usar coordenadas o abrir Google Earth</summary><div className="mt-3 space-y-3"><CoordinateFields latitud={latitud} longitud={longitud} onChange={(lat, lng) => { setLatitud(lat); setLongitud(lng); if (lat !== null && lng !== null && geometria?.type === 'Point' && getCoordinates(lat, lng)) onGeometriaChange({ type: 'Point', coordinates: [lng, lat] }); }} /><a href={coordinates ? googleEarthUrl(coordinates) : 'https://earth.google.com/web/'} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-green-700 underline underline-offset-4">Abrir Google Earth en otra pestaña ↗</a><p className="text-xs leading-relaxed text-gray-500">En Google Earth dibujá un polígono o creá un marcador, exportalo como KML/KMZ y subilo arriba. También podés pegar sus coordenadas en grados decimales.</p></div></details>
        </div>}

        {mode === 'gps' && <p className="mb-3 text-xs leading-relaxed text-gray-500">Usá esta opción si estás físicamente en el campo. Si estás en tu casa o en una oficina, elegí Marcar en mapa o Google Earth.</p>}

        {/* GPS actual */}
        {mode === 'gps' && (
          coordinates ? (
            <div className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-xl">
              <div className="flex items-center gap-2">
                <MapPin size={14} className="text-green-700 shrink-0" />
                <span className="text-xs text-green-800 font-mono">
                  {coordinates.latitud.toFixed(5)}, {coordinates.longitud.toFixed(5)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => { setLatitud(null); setLongitud(null); }}
                className="text-gray-400 hover:text-red-500 transition-colors text-xs px-1"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onGps}
              disabled={gpsLoading}
              className="flex items-center gap-2 w-full justify-center py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-500 hover:border-green-400 hover:text-green-700 hover:bg-green-50 transition-all disabled:opacity-50"
            >
              {gpsLoading
                ? <Loader2 size={15} className="animate-spin" />
                : <Navigation size={15} />}
              {gpsLoading ? 'Obteniendo ubicación...' : 'Usar mi ubicación actual'}
            </button>
          )
        )}

        {mode === 'mapa' && <div className="space-y-3"><p className="text-xs text-gray-500">Marcá un punto para ubicar el campo o dibujá su contorno.</p>{mapa}</div>}
        {geometria && <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => downloadCampoKml({ nombre: nombreCampo || 'Campo', hectareas: geometryHectares(geometria), geometria, latitud, longitud, ubicacion })} className="min-h-11 rounded-lg border border-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-700">Descargar para Google Earth (.kml)</button><button type="button" onClick={() => { onGeometriaChange(null); setLatitud(null); setLongitud(null); }} className="min-h-11 rounded-lg px-3 py-2 text-sm text-red-600">Quitar ubicación y contorno</button></div>}
      </div>
    </div>
  );
}
