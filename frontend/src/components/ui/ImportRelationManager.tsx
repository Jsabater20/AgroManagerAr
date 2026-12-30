import { useRef, useState } from 'react';
import { Link,useParams } from 'react-router-dom';
import { importacionesApi } from '../../api/importaciones.api';
import type { ImportRelationPayload } from '../../api/importaciones.api';
import type { SistemaLoteGanadero } from '../../api/types';
import { getErrorMessage } from '../../lib/errorMessage';
import { importAttempt } from '../../lib/importAttempt';
import type { ImportAttempt } from '../../lib/importAttempt';

export default function ImportRelationManager({kind,names,options,owner,disabled,onAssign,onCreated,valueFor,parentCampos=[]}:{
  kind:'CAMPO'|'LOTE'|'LOTE_GANADERO';names:string[];options:Array<{id:number;nombre:string}>;owner:boolean;disabled:boolean;
  onAssign:(name:string,id:string)=>void;onCreated:(record:{id:number;nombre:string},original:string)=>Promise<void>;
  valueFor:(name:string)=>string|undefined;
  parentCampos?:Array<{id:number;nombre:string}>;
}) {
  const {orgId}=useParams();
  const [open,setOpen]=useState(false);const [original,setOriginal]=useState('');const [nombre,setNombre]=useState('');
  const [hectareas,setHectareas]=useState('');const [campoId,setCampoId]=useState('');const [sistema,setSistema]=useState('');
  const [cantidad,setCantidad]=useState('');const [fecha,setFecha]=useState('');const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const [uncertain,setUncertain]=useState(false);
  const pending=useRef<ImportAttempt|null>(null);const inFlight=useRef(false);
  const label=kind==='CAMPO'?'campo':kind==='LOTE'?'lote agrícola':'lote ganadero';
  function begin(name:string) {setOriginal(name);setNombre(name);setHectareas('');setSistema('');setCantidad('');setFecha('');setConfirmed(false);setError('');setOpen(true);pending.current=null;}
  async function create() {
    if(!confirmed||inFlight.current)return;
    const payload:ImportRelationPayload=kind==='CAMPO'?{tipo:kind,campo:{nombre,hectareas:Number(hectareas)}}:kind==='LOTE'?{tipo:kind,campoId:Number(campoId),lote:{nombre,hectareas:Number(hectareas)}}:{tipo:kind,loteGanadero:{nombre,sistema:sistema as SistemaLoteGanadero,cantidadInicial:Number(cantidad),fechaIngreso:fecha}};
    inFlight.current=true;setBusy(true);setError('');
    try {pending.current=await importAttempt(pending.current,payload);const result=await importacionesApi.crearRelacion(payload,pending.current.key);await onCreated(result,original);setUncertain(false);setOpen(false);}
    catch(cause){const status=(cause as {response?:{status?:number}})?.response?.status;setUncertain(!status||status>=500);setError(getErrorMessage(cause,'No se confirmó la respuesta. Reintentá la misma creación para recuperar el resultado.'));}
    finally{inFlight.current=false;setBusy(false);}
  }
  return <section className="my-4 space-y-3 rounded-xl border border-sky-300 bg-sky-50 p-3 text-sky-950 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-100">
    <h3 className="font-bold">Resolver {kind==='CAMPO'?'campos':kind==='LOTE'?'lotes agrícolas':'lotes ganaderos'} antes de importar</h3>
    <p className="text-sm">Elegí un registro existente, dejá la relación sin asignar o pedile al owner que lo prepare. No se crean registros al leer el archivo.</p>
    <div className="grid gap-3 sm:grid-cols-2">{names.map(name=><div className="space-y-1" key={name}><label className="text-sm">{name}<select disabled={disabled||busy||uncertain} className="input mt-1 w-full" value={valueFor(name)??"pending"} onChange={event=>onAssign(name,event.target.value)}><option value="pending" disabled>Elegir destino o dejar sin asignar</option><option value="">Dejar sin asignar</option>{options.map(item=><option key={item.id} value={item.id}>{item.nombre}</option>)}</select></label>{owner&&<button disabled={disabled||busy||uncertain} type="button" className="text-sm underline" onClick={()=>begin(name)}>Crear {label} para este grupo</button>}</div>)}</div>
    {owner&&<button type="button" disabled={disabled||busy||uncertain} className="rounded-lg border px-3 py-2 text-sm" onClick={()=>begin('')}>Crear {label}</button>}
    <Link className="ml-2 text-sm underline" to={'/org/'+orgId+'/'+(kind==='LOTE_GANADERO'?'ganado':'campos')}>Prepararlo desde su sección</Link>
    {!owner&&<p className="text-sm">Solo el owner puede crear nuevas relaciones desde este asistente.</p>}
    {open&&<form className="space-y-3 rounded-lg border border-sky-400 bg-white p-3 dark:bg-slate-900" onSubmit={event=>{event.preventDefault();void create();}}>
      <h4 className="font-semibold">Confirmar creación de {label}</h4>
      <p className="text-xs">Se guardará ahora, separado de la importación. Si cancelás la carga después, esta relación seguirá existiendo. Revisá primero las coincidencias de la lista.</p>
      <fieldset disabled={busy||uncertain} className="space-y-3">
      <label className="block text-sm">Nombre *<input required disabled={busy} className="input mt-1 w-full" value={nombre} onChange={event=>{setNombre(event.target.value);setConfirmed(false);}}/></label>
      {kind==='LOTE'&&<label className="block text-sm">Campo *<select required disabled={busy} className="input mt-1 w-full" value={campoId} onChange={event=>{setCampoId(event.target.value);setConfirmed(false);}}><option value="">Elegir campo</option>{parentCampos.map(item=><option key={item.id} value={item.id}>{item.nombre}</option>)}</select></label>}
      {kind!=='LOTE_GANADERO'?<label className="block text-sm">Hectáreas *<input required disabled={busy} type="number" min="0.1" step="any" className="input mt-1 w-full" value={hectareas} onChange={event=>{setHectareas(event.target.value);setConfirmed(false);}}/></label>:<>
        <label className="block text-sm">Sistema *<select required disabled={busy} className="input mt-1 w-full" value={sistema} onChange={event=>{setSistema(event.target.value);setConfirmed(false);}}><option value="">Elegir sistema</option>{['CRIA_PROPIA','INVERNADA_COMPRADA','FEEDLOT'].map(item=><option key={item}>{item}</option>)}</select></label>
        <label className="block text-sm">Cantidad inicial *<input required disabled={busy} type="number" min="1" step="1" className="input mt-1 w-full" value={cantidad} onChange={event=>{setCantidad(event.target.value);setConfirmed(false);}}/></label>
        <label className="block text-sm">Fecha de ingreso *<input required disabled={busy} type="date" className="input mt-1 w-full" value={fecha} onChange={event=>{setFecha(event.target.value);setConfirmed(false);}}/></label>
        <p className="text-xs">La cantidad inicial no se calcula ni se suma automáticamente a partir de los animales de la planilla.</p>
      </>}
      <label className="flex gap-2 text-sm"><input required disabled={busy} type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/>Revisé estos datos y confirmo crear un registro nuevo.</label>
      </fieldset>
      {uncertain&&<p role="alert" className="text-sm">La respuesta está pendiente. Reintentá sin modificar los datos para evitar duplicados.</p>}
      {error&&<p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
      <button type="submit" disabled={disabled||busy||!confirmed} className="rounded-lg bg-sky-800 px-3 py-2 text-white disabled:opacity-50">{busy?'Creando…':'Crear y usar '+label}</button><button type="button" disabled={busy} className="ml-2 text-sm underline" onClick={()=>setOpen(false)}>Cancelar creación</button>
    </form>}
  </section>;
}
