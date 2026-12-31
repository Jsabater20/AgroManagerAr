import { draftValue } from '../../lib/importDraft';
import type { ImportDraftProps } from '../../lib/importDraft';
import ImportDraftSave from './ImportDraftSave';
import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import WorkbookImportInput from './WorkbookImportInput';
import ImportRowEditor from './ImportRowEditor';
import { mappedValue, suggestColumns } from '../../lib/flexibleImport';
import type { NumberFormat, PreparedSheet } from '../../lib/flexibleImport';
import { bulkImportEdit, overlayEdits } from '../../lib/importEdits';
import type { ImportEdits } from '../../lib/importEdits';
import { importSource } from '../../lib/importSource';
import type { ImportSource } from '../../lib/importSource';
import { importAttempt, forgetImportAttempt, isRevertedImportError } from '../../lib/importAttempt';
import type { ImportAttempt } from '../../lib/importAttempt';
import { applyDomainDefaults, choiceLabel, domainImportLimit, domainImportWarnings, domainRowKey, domainSpecs, prepareDomainRow } from '../../lib/domainImport';
import type { DomainContext, DomainImportMode } from '../../lib/domainImport';
import { importDomainRows } from '../../api/domain-import.api';
import { getErrorMessage } from '../../lib/errorMessage';
import { ensureImportQuota } from '../../api/import-quota.api';
import ImportQuotaPreview from './ImportQuotaPreview';

export default function DomainImportModal({mode,context={},targetId,onClose,onComplete,onImport,loading=false,initialSheet,initialFormat='argentina',defaultValues,draft,onCheckpoint,onSaveDraft}:{mode:DomainImportMode;context?:DomainContext;targetId?:number;onClose:()=>void;onComplete?:(count:number)=>void|Promise<void>;onImport?:(rows:Record<string,unknown>[],key:string,source?:ImportSource)=>Promise<{importados:number}>;loading?:boolean;initialSheet?:PreparedSheet;initialFormat?:NumberFormat;defaultValues?:Record<string,string>} & ImportDraftProps) {
  const spec=domainSpecs[mode];
  const {orgId}=useParams();
  const client=useQueryClient();
  const [sheet,setSheet]=useState<PreparedSheet|null>(draftValue(draft,'sheet',initialSheet??null));
  const [mapping,setMapping]=useState<Partial<Record<string,string>>>(draftValue(draft,'mapping',()=>initialSheet?suggestColumns(initialSheet.columns,spec.fields).mapping:{}));
  const [format,setFormat]=useState<NumberFormat>(draftValue(draft,'format',initialFormat));
  const [edits,setEdits]=useState<ImportEdits>(draftValue(draft,'edits',{}));
  const [excluded,setExcluded]=useState<Record<number,boolean>>(draftValue(draft,'excluded',{}));
  const [reviewed,setReviewed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [uncertain,setUncertain]=useState(draftValue(draft,'uncertain',false));
  const [error,setError]=useState('');
  const [done,setDone]=useState<number|null>(draftValue(draft,'done',null));
  const [scope,setScope]=useState<'empty'|'included'>('empty');
  const attempt=useRef<ImportAttempt|null>(draftValue(draft,'attempt',null));
  const inFlight=useRef(false);
  const lastRequest=useRef<{payload:Record<string,unknown>[];key:string;source?:ImportSource}|null>(draftValue(draft,'lastRequest',null));
  function snapshot(overrides:Record<string,unknown>={}) { return {sheet,mapping,format,edits,excluded,uncertain,done,targetId,attempt:attempt.current,lastRequest:lastRequest.current,...overrides}; }

  const data=overlayEdits((sheet?.rows??[]).map(row=>applyDomainDefaults(Object.fromEntries(spec.fields.map(item=>[item.id,mappedValue(row,mapping[item.id],item.kind==='integer'?'number':item.kind??'text',format)])),mapping,defaultValues)),edits);
  const prepared=data.map((row,index)=>{
    try {
      for(const item of spec.fields){const source=mapping[item.id];if(edits[index]?.[item.id]===undefined&&source&&sheet?.cellIssues[index]?.[source])throw Error(sheet.cellIssues[index][source]);}
      return {payload:prepareDomainRow(mode,row,context),error:''};
    }catch(cause){return {payload:null,error:cause instanceof Error?cause.message:'Revisá la fila.'};}
  });
  const keys=new Map<string,number>();
  prepared.forEach((row,index)=>{if(!excluded[index]&&row.payload){const key=domainRowKey(mode,row.payload);keys.set(key,(keys.get(key)??0)+1);}});
  function issue(_row:Record<string,string>,index:number):string {
    const row=prepared[index];
    if(row?.error)return row.error;
    if(row?.payload&&(keys.get(domainRowKey(mode,row.payload))??0)>1)return 'Registro repetido en la planilla. Excluí la copia.';
    return '';
  }
  const included=prepared.flatMap((row,index)=>excluded[index]?[]:[{...row,index}]);
  const rowLimit=domainImportLimit(mode);
  const overLimit=included.length>rowLimit;
  const warnings=domainImportWarnings(mode,included.map(row=>data[row.index]));
  const duplicateMapping=Object.values(mapping).filter(Boolean).length!==new Set(Object.values(mapping).filter(Boolean)).size;
  function reset(){setSheet(null);setMapping({});setEdits({});setExcluded({});setReviewed(false);setError('');setDone(null);setUncertain(false);attempt.current=null;lastRequest.current=null;}
  async function submit(retry=false){
    if(inFlight.current)return;
    if(!retry&&(!reviewed||duplicateMapping||!included.length||overLimit||loading||included.some(row=>issue(data[row.index],row.index))))return;
    inFlight.current=true;setBusy(true);setError('');
    try {
      let request=retry?lastRequest.current:null;
      if(!request){
        const payload=included.map(row=>row.payload!);
        attempt.current=await importAttempt(attempt.current,{mode,targetId,payload});
        request={payload,key:attempt.current.key,source:importSource(sheet,excluded)};lastRequest.current=request;
      }
      if(!retry)await ensureImportQuota(mode,request.payload);
      await onCheckpoint?.(snapshot({uncertain:true}));
      const count=onImport?(await onImport(request.payload,request.key,request.source)).importados:await importDomainRows(mode,request.payload,request.key,targetId,request.source);
      setDone(count);setUncertain(false);
      await onCheckpoint?.(snapshot({done:count,uncertain:false})).catch(()=>undefined);
      await Promise.all(spec.queryKeys.map(key=>client.invalidateQueries({queryKey:[key]})));
      await onComplete?.(count);
    }catch(cause){if(isRevertedImportError(cause)){if(lastRequest.current)forgetImportAttempt(lastRequest.current.key);attempt.current=null;lastRequest.current=null;setReviewed(false);}const status=(cause as {response?:{status?:number}})?.response?.status;setUncertain(!status||status>=500);await onCheckpoint?.(snapshot({uncertain:!status||status>=500,lastError:cause instanceof Error?cause.message:'Revisá la confirmación anterior.'})).catch(()=>undefined);setError(getErrorMessage(cause,'No se confirmó la respuesta. Reintentá la solicitud original.'));}
    finally{inFlight.current=false;setBusy(false);}
  }
  return <div role="dialog" aria-modal="true" aria-label={'Importar '+spec.title} className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3">
    <section className="flex max-h-[92vh] w-full max-w-6xl flex-col rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
      <header className="flex items-start justify-between gap-3 border-b border-slate-200 p-5 dark:border-slate-700"><div><h2 className="text-xl font-bold">Importar {spec.title}</h2><p className="mt-2 max-w-3xl text-sm text-slate-700 dark:text-slate-300">{spec.note}</p></div><button disabled={busy} type="button" onClick={onClose} className="rounded-lg border px-3 py-2">Cerrar</button></header>
      <main className="overflow-y-auto p-5">
        <ImportDraftSave disabled={busy} snapshot={snapshot} save={onSaveDraft}/>
        {defaultValues&&<p className="mb-3 rounded-xl border border-sky-400 bg-sky-50 p-3 text-sm text-sky-950 dark:bg-sky-950 dark:text-sky-100">Destino preseleccionado para columnas ausentes: {Object.entries(defaultValues).map(([key,value])=>(spec.fields.find(field=>field.id===key)?.label??key)+': '+value).join(' · ')}. Revisalo en la vista previa. Si tu archivo ya tiene esa columna, se respeta lo que indique.</p>}
        <fieldset disabled={busy||uncertain||done!==null}>
          <p className="mb-3 text-sm">1. Elegí archivo y hoja. 2. Revisá las columnas y destinos. 3. Corregí o excluí filas. 4. Confirmá la carga.</p>
          {initialSheet?<p className="mb-3 text-sm">Hoja del centro de importación: {initialSheet.origen?.archivo} · {initialSheet.origen?.hoja}. Revisá las columnas antes de confirmar.</p>:<WorkbookImportInput fields={spec.fields} disabled={busy||done!==null} onReset={reset} onPrepared={(preparedSheet,numberFormat)=>{setSheet(preparedSheet);setFormat(numberFormat);setMapping(suggestColumns(preparedSheet.columns,spec.fields).mapping);setReviewed(false);}}/>}
          {sheet&&<>
            <div className="my-4 grid gap-3 sm:grid-cols-3">{spec.fields.map(item=><label key={item.id} className="text-sm font-medium">{item.label}{item.required?' *':' (opcional)'}<select className="input mt-1 w-full" value={mapping[item.id]??''} onChange={event=>{setMapping(current=>({...current,[item.id]:event.target.value||undefined}));setEdits({});setReviewed(false);}}><option value="">No importar columna</option>{sheet.headers.map(header=><option key={header}>{header}</option>)}</select>{item.values&&<span className="mt-1 block text-xs text-slate-600 dark:text-slate-400">{item.values.join(' · ')}</span>}</label>)}</div>
            {duplicateMapping&&<p role="alert" className="text-red-700 dark:text-red-300">No asignes la misma columna a más de un dato.</p>}
            <p className="my-2 text-sm text-slate-700 dark:text-slate-300">Columnas del archivo que no se guardarán: {sheet.headers.filter(header=>!Object.values(mapping).includes(header)).join(', ')||'ninguna'}. Revisalas antes de confirmar.</p>
            <p className="my-2 text-xs text-slate-600 dark:text-slate-400">En las correcciones usá números sin separadores de miles, con punto decimal. Las fechas admiten DD/MM/AAAA o AAAA-MM-DD. Descargá los pendientes antes de salir si querés conservar tus correcciones.</p>
            {spec.fields.some(item=>item.relation)&&<details open className="my-4 rounded-xl border border-sky-300 bg-sky-50 p-3 text-sky-950 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-100"><summary className="cursor-pointer font-semibold">Resolver destinos sin ir fila por fila</summary><p className="my-2 text-sm">Las coincidencias únicas se reconocen por nombre. Si no hay coincidencia o es ambigua, elegí el destino. No se crean relaciones automáticamente.</p><label className="block text-sm">Aplicar a<select className="input my-2 w-full" value={scope} onChange={event=>setScope(event.target.value as typeof scope)}><option value="empty">Solo vacíos de filas incluidas</option><option value="included">Todas las filas incluidas (reemplaza su destino)</option></select></label><div className="grid gap-3 sm:grid-cols-2">{spec.fields.filter(item=>item.relation).map(item=><label key={item.id} className="text-sm">{item.label}<select aria-label={'Resolver '+item.label} className="input mt-1 w-full" value="" onChange={event=>{if(event.target.value)setEdits(bulkImportEdit(data,excluded,edits,item.id,event.target.value,scope,''));}}><option value="">Elegir y aplicar destino</option>{(context.choices?.[item.id]??[]).map(choice=><option key={choiceLabel(choice)} value={choiceLabel(choice)}>{choiceLabel(choice)}</option>)}</select>{!(context.choices?.[item.id]??[]).length&&<span className="text-xs">No hay destinos disponibles. Preparalos en su sección y volvé a abrir el asistente.</span>}</label>)}</div><p className="mt-2 text-xs">Para resolver un grupo, usá también “Reemplazar un valor específico” en la corrección masiva de abajo.</p><Link className="mt-2 inline-block text-sm font-semibold underline" to={'/org/'+orgId+'/importaciones'}>Ver orden recomendado y preparar destinos</Link></details>}
            <label className="my-3 flex gap-2 text-sm"><input type="checkbox" checked={reviewed} onChange={event=>setReviewed(event.target.checked)}/>Revisé las columnas y los destinos. Las columnas “No importar” quedarán fuera.</label>
          </>}
        </fieldset>
        {sheet&&<ImportRowEditor quotaMode={mode} quotaRows={prepared.map(row=>row.payload)} rows={data} fields={spec.fields.map(item=>({id:item.id,label:item.label,optional:!item.required}))} sourceRows={sheet.sourceRows} excluded={excluded} edits={edits} disabled={busy||uncertain||done!==null} completed={done!==null} downloadDisabled={busy} onEdits={setEdits} onExcluded={setExcluded} issue={issue}/>}
        {sheet&&done===null&&<p className="my-3 text-sm">Límite técnico: {rowLimit} registros por confirmación. Los cupos y permisos de tu cuenta se vuelven a validar en el servidor antes de guardar.</p>}
        {overLimit&&done===null&&<p role="alert" className="my-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">Incluiste {included.length} registros; esta carga admite hasta {rowLimit}. Excluí las filas restantes y descargalas como pendientes antes de confirmar.</p>}
        {done===null&&warnings.map(warning=><p key={warning} role="status" className="my-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">{warning}</p>)}
        {done===null&&<ImportQuotaPreview mode={mode} rows={included.filter(row=>row.payload&&!issue(data[row.index],row.index)).map(row=>row.payload!)}/>}
        {loading&&<p className="my-3 text-sm">Verificando los destinos accesibles…</p>}
        {error&&<p role="alert" className="my-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}
        {uncertain&&done===null&&<p className="my-3 text-sm">Las ediciones están pausadas. <button disabled={busy} type="button" className="font-semibold underline" onClick={()=>void submit(true)}>Reintentar confirmación original</button></p>}
        {done!==null&&<p role="status" className="my-4 rounded-xl border border-emerald-300 bg-emerald-50 p-4 font-semibold text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100">Se importaron {done} registros. {Object.values(excluded).filter(Boolean).length} filas excluidas: podés descargarlas para revisarlas después.</p>}
      </main>
      <footer className="flex justify-end gap-3 border-t border-slate-200 p-4 dark:border-slate-700"><button disabled={busy} type="button" onClick={onClose} className="rounded-lg border px-4 py-2">{done===null?'Cerrar':'Listo'}</button>{sheet&&done===null&&<button disabled={busy||uncertain||loading||!reviewed||duplicateMapping||!included.length||overLimit||included.some(row=>Boolean(issue(data[row.index],row.index)))} type="button" onClick={()=>void submit()} className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy?'Importando…':'Confirmar '+included.length+' registros'}</button>}</footer>
    </section>
  </div>;
}
