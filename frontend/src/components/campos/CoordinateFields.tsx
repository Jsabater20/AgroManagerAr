import { useId } from 'react';
import type { ClipboardEvent } from 'react';
import { getCoordinates, parseCoordinatePair } from '../../lib/googleEarth';

export default function CoordinateFields({ latitud, longitud, onChange }: {
  latitud: number | null;
  longitud: number | null;
  onChange: (latitud: number | null, longitud: number | null) => void;
}) {
  const id = useId();
  const incomplete = (latitud !== null || longitud !== null) && !getCoordinates(latitud, longitud);
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pair = parseCoordinatePair(event.clipboardData.getData('text'));
    if (!pair) return;
    event.preventDefault();
    onChange(pair.latitud, pair.longitud);
  };
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold text-gray-700">Coordenadas del campo</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <label htmlFor={`${id}-lat`} className="block text-xs font-medium text-gray-600">Latitud
          <input id={`${id}-lat`} type="number" inputMode="decimal" min={-90} max={90} step="any" value={latitud ?? ''} required={longitud !== null} onChange={(event) => onChange(Number.isFinite(event.currentTarget.valueAsNumber) ? event.currentTarget.valueAsNumber : null, longitud)} onPaste={onPaste} className="input mt-1" placeholder="Ej: -34.6037" aria-describedby={`${id}-help`} />
        </label>
        <label htmlFor={`${id}-lng`} className="block text-xs font-medium text-gray-600">Longitud
          <input id={`${id}-lng`} type="number" inputMode="decimal" min={-180} max={180} step="any" value={longitud ?? ''} required={latitud !== null} onChange={(event) => onChange(latitud, Number.isFinite(event.currentTarget.valueAsNumber) ? event.currentTarget.valueAsNumber : null)} onPaste={onPaste} className="input mt-1" placeholder="Ej: -58.3816" aria-describedby={`${id}-help`} />
        </label>
      </div>
      <p id={`${id}-help`} className="text-xs leading-relaxed text-gray-500">Usá grados decimales con punto. Si ya tenés el par de Google Earth, podés pegar <strong>latitud, longitud</strong> en cualquiera de los dos casilleros.</p>
      {incomplete && <p role="status" className="text-xs text-amber-700">Completá ambas coordenadas: latitud entre -90 y 90, longitud entre -180 y 180.</p>}
    </fieldset>
  );
}
