import {
  Download,
  ExternalLink,
  FileUp,
  Globe2,
  MapPin,
  Pencil,
} from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import {
  downloadCampoKml,
  getCoordinates,
  googleEarthUrl,
} from '../../lib/googleEarth';
import {
  geometryCenter,
  isCampoGeometry,
  type CampoGeometry,
} from '../../lib/campoGeometry';
import GoogleEarthGuide from './GoogleEarthGuide';

const CampoGeometryMap = lazy(() => import('./CampoGeometryMap'));
const GoogleEarthUpdate = lazy(() => import('./GoogleEarthUpdate'));

interface Props {
  campo: {
    nombre: string;
    hectareas: number;
    ubicacion?: string | null;
    latitud?: number | string | null;
    longitud?: number | string | null;
    geometria?: unknown;
  };
  onEdit: () => void;
  onSaveGeometry: (geometry: CampoGeometry) => Promise<void>;
}

export default function GoogleEarthPanel({
  campo,
  onEdit,
  onSaveGeometry,
}: Props) {
  const geometry = isCampoGeometry(campo.geometria) ? campo.geometria : null;
  const hasBoundary = geometry && geometry.type !== 'Point';
  const [showMap, setShowMap] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const coordinates =
    getCoordinates(campo.latitud, campo.longitud) ??
    (geometry ? geometryCenter(geometry) : null);

  return (
    <section
      className="my-6 overflow-hidden rounded-2xl border border-emerald-200 bg-white dark:border-emerald-900 dark:bg-gray-900"
      aria-labelledby="campo-earth-title"
    >
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="shrink-0 rounded-xl bg-emerald-50 p-3 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <Globe2 size={25} aria-hidden="true" />
          </span>
          <div>
            <h2
              id="campo-earth-title"
              className="font-bold text-gray-900 dark:text-gray-100"
            >
              Tu campo en Google Earth
            </h2>
            <p className="mt-1 max-w-lg text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {hasBoundary
                ? 'Llevá el contorno a Google Earth para verlo sobre sus imágenes, marcar cambios y traerlos de vuelta.'
                : coordinates
                  ? 'Abrí la ubicación en Google Earth y marcá los límites de tu campo. Después, subí el archivo para guardarlos acá.'
                  : 'Buscá y marcá tu campo en Google Earth. Después, subí el archivo para guardar su ubicación en AgroManager.'}
            </p>
            {coordinates && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                <MapPin size={13} aria-hidden="true" />
                <span className="break-all font-mono">
                  {coordinates.latitud.toFixed(5)},{' '}
                  {coordinates.longitud.toFixed(5)}
                </span>
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:max-w-64">
          <a
            href={
              coordinates
                ? googleEarthUrl(coordinates)
                : 'https://earth.google.com/web/'
            }
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            {coordinates
              ? 'Ver ubicación en Google Earth'
              : 'Marcar en Google Earth'}{' '}
            <ExternalLink size={15} className="shrink-0" aria-hidden="true" />
            <span className="sr-only">(abre otra pestaña)</span>
          </a>
          {coordinates && (
            <button
              type="button"
              onClick={() => downloadCampoKml(campo)}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              <Download size={15} aria-hidden="true" />
              {hasBoundary
                ? 'Descargar contorno para Earth'
                : 'Descargar marcador para Earth'}
            </button>
          )}
          {!showImport && (
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-emerald-300 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-200 dark:hover:bg-emerald-950"
            >
              <FileUp size={16} aria-hidden="true" />
              Subir cambios de Google Earth
            </button>
          )}
          {!coordinates && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300"
            >
              <Pencil size={14} aria-hidden="true" />
              Ingresar coordenadas
            </button>
          )}
        </div>
      </div>
      <div className="space-y-4 border-t border-gray-100 p-5 dark:border-gray-800">
        <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
          Google Earth se abre en otra pestaña.{' '}
          {hasBoundary
            ? 'Para ver allí el contorno, descargá el KML e importalo en Earth.'
            : coordinates
              ? 'Podés importar el marcador descargado en Earth y usarlo como referencia para dibujar los límites.'
              : 'Al terminar de marcarlo en Earth, exportá el KML y elegí “Subir cambios de Google Earth”.'}
        </p>
        <GoogleEarthGuide viewing hasLocation={Boolean(coordinates)} />
        {showImport && (
          <Suspense
            fallback={
              <p role="status" className="text-sm text-gray-500">
                Cargando importación…
              </p>
            }
          >
            <GoogleEarthUpdate
              hectares={campo.hectareas}
              onSave={onSaveGeometry}
              onClose={() => setShowImport(false)}
            />
          </Suspense>
        )}
        {(geometry || coordinates) && (
          <div>
            <button
              type="button"
              aria-expanded={showMap}
              onClick={() => setShowMap((value) => !value)}
              className="min-h-11 text-sm font-semibold text-emerald-700 dark:text-emerald-300"
            >
              {showMap ? 'Cerrar mapa' : 'Ver campo en el mapa de AgroManager'}
            </button>
            {showMap && (
              <Suspense
                fallback={
                  <p role="status" className="text-sm text-gray-500">
                    Cargando mapa…
                  </p>
                }
              >
                <CampoGeometryMap geometry={geometry} reference={coordinates} />
              </Suspense>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
