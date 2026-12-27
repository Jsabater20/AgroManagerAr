import { Download, ExternalLink, Globe2, MapPin, Pencil } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { downloadCampoKml, getCoordinates, googleEarthUrl } from '../../lib/googleEarth';
import { geometryCenter, isCampoGeometry } from '../../lib/campoGeometry';
const CampoGeometryMap = lazy(() => import('./CampoGeometryMap'));

interface Props {
  campo: { nombre: string; hectareas: number; ubicacion?: string | null; latitud?: number | string | null; longitud?: number | string | null; geometria?: unknown };
  onEdit: () => void;
}

export default function GoogleEarthPanel({ campo, onEdit }: Props) {
  const geometry = isCampoGeometry(campo.geometria) ? campo.geometria : null;
  const hasBoundary = geometry && geometry.type !== 'Point';
  const [showMap, setShowMap] = useState(false);
  const coordinates = getCoordinates(campo.latitud, campo.longitud) ?? (geometry ? geometryCenter(geometry) : null);
  const download = () => {
    downloadCampoKml(campo);
  };

  return (
    <section className="my-6 overflow-hidden rounded-2xl border border-emerald-200 bg-white dark:border-emerald-900 dark:bg-gray-900" aria-labelledby="campo-earth-title">
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3"><span className="rounded-xl bg-emerald-50 p-3 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><Globe2 size={25} aria-hidden="true" /></span><div>
          <h2 id="campo-earth-title" className="font-bold text-gray-900">Ubicación y Google Earth</h2>
          <p className="mt-1 max-w-lg text-sm leading-relaxed text-gray-600">{hasBoundary ? 'Tu campo tiene un contorno guardado. Podés verlo en el mapa o descargarlo para Google Earth.' : coordinates ? 'Explorá la ubicación de tu campo en Google Earth o llevate el marcador para usarlo allá.' : 'Guardá las coordenadas de este campo para consultarlo en Google Earth.'}</p>
          {coordinates && <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-500"><MapPin size={13} aria-hidden="true" /><span className="font-mono">{coordinates.latitud.toFixed(5)}, {coordinates.longitud.toFixed(5)}</span></p>}
        </div></div>
        <div className="flex shrink-0 flex-col gap-2">
          {coordinates ? <>
            <a href={googleEarthUrl(coordinates)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800">Abrir en Google Earth <ExternalLink size={15} aria-hidden="true" /><span className="sr-only">(abre otra pestaña)</span></a>
            <button type="button" onClick={download} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"><Download size={15} aria-hidden="true" />{hasBoundary ? 'Descargar contorno (.kml)' : 'Descargar ubicación (.kml)'}</button>
          </> : <button type="button" onClick={onEdit} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"><Pencil size={15} aria-hidden="true" />Agregar coordenadas</button>}
        </div>
      </div>
      {geometry && <div className="border-t border-gray-100 p-5"><button type="button" aria-expanded={showMap} onClick={() => setShowMap((value) => !value)} className="mb-3 min-h-11 text-sm font-semibold text-emerald-700">{showMap ? 'Cerrar mapa' : 'Ver campo en el mapa'}</button>{showMap && <Suspense fallback={<p role="status" className="text-sm text-gray-500">Cargando mapa…</p>}><CampoGeometryMap geometry={geometry} reference={coordinates} /></Suspense>}</div>}
      {coordinates && <details className="group border-t border-gray-100 px-5 py-3"><summary className="cursor-pointer text-xs font-semibold text-emerald-700 dark:text-emerald-300">¿Cómo llevo esta ubicación a Google Earth?</summary><ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-gray-600"><li>Descargá el archivo .kml con el botón de arriba.</li><li>En Google Earth, usá Archivo → Abrir archivo KML local. En Earth Pro, elegí Archivo → Abrir.</li><li>Seleccioná el archivo descargado. Vas a ver la ubicación o el contorno guardado del campo.</li></ol><p className="mt-3 text-xs leading-relaxed text-gray-500">{hasBoundary ? 'El archivo incluye el contorno guardado del campo. La superficie del dibujo es aproximada.' : 'El archivo contiene un punto de ubicación. Los campos anteriores sin contorno siguen usando su marcador.'}</p></details>}
    </section>
  );
}
