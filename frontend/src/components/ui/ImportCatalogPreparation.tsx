import { useRef, useState } from 'react';
import { cultivosApi } from '../../api/cultivos.api';
import { campaniasApi } from '../../api/campanias.api';
import { getErrorMessage } from '../../lib/errorMessage';

export default function ImportCatalogPreparation({ onCreated,initialKind='cultivo',initialName='',expanded=false }: { onCreated: (created:{id:number;nombre:string;fechaInicio?:string;fechaFin?:string|null},kind:string) => Promise<unknown>;initialKind?:string;initialName?:string;expanded?:boolean }) {
  const [kind, setKind] = useState(initialKind);
  const [name, setName] = useState(initialName);
  const [date, setDate] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const inFlight = useRef(false);
  return <details open={expanded||undefined} className="rounded-xl border p-3"><summary className="cursor-pointer font-semibold">{initialName?'Crear '+(initialKind==='campania'?'campaña':'tipo de cultivo')+' «'+initialName+'»':'Preparar un tipo de cultivo o campaña'}</summary><form className="mt-3 space-y-3" onSubmit={async event => {
    event.preventDefault();
    if (!confirmed || inFlight.current) return;
    inFlight.current = true; setBusy(true); setMessage('');
    try {
      const existing = kind === 'cultivo' ? await cultivosApi.getAll() : await campaniasApi.getAll();
      if (existing.some(item => item.nombre.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase())) throw new Error('Ese nombre ya existe. Actualizá los destinos y elegilo.');
      const created=kind === 'cultivo'?await cultivosApi.create({ nombre: name.trim() }):await campaniasApi.create({ nombre: name.trim(), fechaInicio: date });
      setConfirmed(false); setMessage('Guardado. Ya podés usarlo en la importación.');
      await onCreated(created,kind);
    } catch (cause) { setMessage(getErrorMessage(cause, 'No se pudo confirmar. Revisá los destinos existentes antes de reintentar.')); }
    finally { inFlight.current = false; setBusy(false); }
  }}><fieldset disabled={busy} className="space-y-3">
    <select aria-label="Tipo de catálogo" className="input w-full" value={kind} onChange={event => { setKind(event.target.value); setConfirmed(false); }}><option value="cultivo">Tipo de cultivo (catálogo compartido)</option><option value="campania">Campaña</option></select>
    <input aria-label="Nombre del destino" required className="input w-full" value={name} onChange={event => { setName(event.target.value); setConfirmed(false); }} placeholder="Nombre" />
    {kind === 'campania' && <label className="block">Fecha de inicio<input required type="date" className="input w-full" value={date} onChange={event => { setDate(event.target.value); setConfirmed(false); }} /></label>}
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />Revisé los existentes y confirmo crear este destino. Se conserva aunque cancele la importación.</label>
    <button disabled={!confirmed || !name.trim()} className="rounded-lg bg-emerald-800 px-3 py-2 text-white disabled:opacity-50">{busy ? 'Guardando…' : 'Confirmar creación'}</button>
  </fieldset>{message && <p role="status" className="text-sm">{message}</p>}</form></details>;
}
