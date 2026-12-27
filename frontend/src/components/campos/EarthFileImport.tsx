import { useEffect, useId, useRef, useState } from 'react';
import { FileUp, Loader2 } from 'lucide-react';
import { readEarthFile, type EarthFeature } from '../../lib/importGoogleEarth';
import type { CampoGeometry } from '../../lib/campoGeometry';

export default function EarthFileImport({
  onSelect,
  onBusyChange,
  context = 'create',
}: {
  onSelect: (geometry: CampoGeometry) => void;
  onBusyChange?: (busy: boolean) => void;
  context?: 'create' | 'update';
}) {
  const id = useId();
  const request = useRef(0);
  const [features, setFeatures] = useState<EarthFeature[]>([]);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState('');
  useEffect(
    () => () => {
      request.current++;
      onBusyChange?.(false);
    },
    [onBusyChange],
  );

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 p-4">
      <label
        htmlFor={id}
        className="flex items-center gap-2 text-sm font-bold text-gray-900"
      >
        <FileUp size={19} className="text-emerald-700" aria-hidden="true" />
        Subir archivo de Google Earth
      </label>
      <p id={`${id}-help`} className="text-xs leading-relaxed text-gray-600">
        Elegí el archivo .kml o .kmz que exportaste desde Google Earth. Máximo 5
        MB.
      </p>
      <input
        id={id}
        aria-describedby={`${id}-help`}
        type="file"
        accept=".kml,.kmz,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz"
        disabled={busy}
        className="block w-full min-w-0 text-sm text-gray-600 file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-3 file:text-sm file:font-semibold file:text-white"
        onChange={async (event) => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          const sequence = ++request.current;
          setBusy(true);
          onBusyChange?.(true);
          setError('');
          setFeatures([]);
          setSelected('');
          setFileName('');
          try {
            const result = await readEarthFile(file);
            if (sequence !== request.current) return;
            setFeatures(result);
            setFileName(file.name);
            if (result.length === 1) {
              setSelected(result[0].id);
              onSelect(result[0].geometry);
            }
          } catch (failure) {
            if (sequence === request.current)
              setError(
                failure instanceof Error
                  ? failure.message
                  : 'No pudimos leer el archivo.',
              );
          } finally {
            if (sequence === request.current) {
              setBusy(false);
              onBusyChange?.(false);
              input.value = '';
            }
          }
        }}
      />
      {busy && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-emerald-700"
        >
          <Loader2 size={16} className="animate-spin" />
          Leyendo archivo…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm leading-relaxed text-red-600">
          {error}
        </p>
      )}
      {features.length > 1 && (
        <label className="block text-sm font-semibold text-gray-700">
          El archivo tiene varios elementos. ¿Cuál es tu campo?
          <select
            value={selected}
            className="input mt-2"
            onChange={(event) => {
              const feature = features.find(
                (item) => item.id === event.target.value,
              );
              setSelected(event.target.value);
              if (feature) onSelect(feature.geometry);
            }}
          >
            <option value="">Seleccioná un campo o marcador</option>
            {features.map((feature) => (
              <option key={feature.id} value={feature.id}>
                {feature.name} ·{' '}
                {feature.geometry.type === 'Point' ? 'Marcador' : 'Contorno'}
              </option>
            ))}
          </select>
        </label>
      )}
      {fileName && selected && (
        <p role="status" className="text-xs font-medium text-emerald-700">
          {fileName}:{' '}
          {features.find((feature) => feature.id === selected)?.geometry
            .type === 'Point'
            ? 'marcador'
            : 'contorno'}{' '}
          cargado. Revisalo en el mapa antes de{' '}
          {context === 'update' ? 'guardar los cambios' : 'crear el campo'}.
        </p>
      )}
    </div>
  );
}
