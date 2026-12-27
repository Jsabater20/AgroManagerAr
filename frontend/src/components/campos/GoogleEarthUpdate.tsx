import { lazy, Suspense, useCallback, useState } from 'react';
import { Loader2 } from 'lucide-react';
import EarthFileImport from './EarthFileImport';
import { geometryCenter, type CampoGeometry } from '../../lib/campoGeometry';

const CampoGeometryMap = lazy(() => import('./CampoGeometryMap'));

interface Props {
  hectares: number;
  onSave: (geometry: CampoGeometry) => Promise<void>;
  onClose: () => void;
}

export default function GoogleEarthUpdate({
  hectares,
  onSave,
  onClose,
}: Props) {
  const [draft, setDraft] = useState<CampoGeometry | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const onBusyChange = useCallback((pending: boolean) => {
    setBusy(pending);
    if (pending) {
      setDraft(null);
      setError('');
    }
  }, []);
  const save = async () => {
    if (!draft || busy || saving) return;
    setSaving(true);
    setError('');
    try {
      await onSave(draft);
      onClose();
    } catch {
      setError(
        'No pudimos guardar la ubicación. Tu archivo sigue cargado; podés volver a intentarlo.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      className="space-y-4 rounded-xl border border-gray-200 bg-gray-50/50 p-4 dark:border-gray-700 dark:bg-gray-950/30"
      aria-label="Actualizar campo desde Google Earth"
    >
      <div>
        <h3 className="font-semibold text-gray-900 dark:text-gray-100">
          Traé lo que marcaste en Google Earth
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          Subí el archivo exportado desde Earth. Vas a poder revisarlo antes de
          reemplazar la ubicación de este campo.
        </p>
      </div>
      <fieldset disabled={saving} className="min-w-0 border-0 p-0">
        <EarthFileImport
          context="update"
          onSelect={(geometry) => {
            setDraft(geometry);
            setError('');
          }}
          onBusyChange={onBusyChange}
        />
      </fieldset>
      {draft && (
        <>
          <Suspense
            fallback={
              <p role="status" className="text-sm text-gray-500">
                Cargando vista previa…
              </p>
            }
          >
            <CampoGeometryMap
              geometry={draft}
              reference={geometryCenter(draft)}
            />
          </Suspense>
          <p className="rounded-lg bg-amber-50 p-3 text-sm leading-relaxed text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            {draft.type === 'Point'
              ? 'El archivo seleccionado es un marcador: reemplazará el contorno anterior por un punto. Para cargar los límites, exportá un polígono desde Earth.'
              : 'Al guardar se reemplazarán el contorno anterior y el punto de referencia por los del archivo.'}{' '}
            Las {Number(hectares).toLocaleString('es-AR')} ha registradas se
            conservan.
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-300">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={onClose}
          className="min-h-11 rounded-lg px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => {
            void save();
          }}
          disabled={!draft || busy || saving}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {saving && (
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          )}
          {saving ? 'Guardando…' : 'Guardar ubicación'}
        </button>
      </div>
    </section>
  );
}
