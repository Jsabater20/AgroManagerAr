import { draftValue } from '../../lib/importDraft';
import type { ImportDraftProps } from '../../lib/importDraft';
import ImportDraftSave from '../../components/ui/ImportDraftSave';
import { useMemo, useRef, useState } from 'react';
import { importSource } from '../../lib/importSource';
import type { ImportSource } from '../../lib/importSource';
import { importAttempt, forgetImportAttempt, isRevertedImportError } from '../../lib/importAttempt';
import type { ImportAttempt } from '../../lib/importAttempt';
import ImportRelationManager from '../../components/ui/ImportRelationManager';
import { useImportRelations } from '../../hooks/useImportRelations';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { maquinariasApi } from '../../api/maquinarias.api';
import type { CreateMaquinariaDto, Maquinaria } from '../../api/types';
import WorkbookImportInput from '../../components/ui/WorkbookImportInput';
import { importDate, mappedValue, suggestColumns } from '../../lib/flexibleImport';
import ImportRowEditor from '../../components/ui/ImportRowEditor';
import { overlayEdits } from '../../lib/importEdits';
import type { ImportEdits } from '../../lib/importEdits';
import type { NumberFormat, PreparedSheet } from '../../lib/flexibleImport';
import { getErrorMessage } from '../../lib/errorMessage';
import { ensureImportQuota } from '../../api/import-quota.api';
import ImportQuotaPreview from '../../components/ui/ImportQuotaPreview';

import { maquinariaImportFields as fields } from '../../lib/importFields';
import type { MaquinariaImportKey as Key } from '../../lib/importFields';
const norm=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const types=['TRACTOR','SEMBRADORA','PULVERIZADORA','COSECHADORA','CAMIONETA','MIXER','ACOPLADO','TOLVA','HERRAMIENTA','OTRO'];
const states=['OPERATIVA','EN_MANTENIMIENTO','FUERA_DE_SERVICIO'];
const enumValue=(value:string,allowed:string[])=>allowed.find(item=>norm(item)===norm(value).replace(/\s+/g,'_'));

export default function MaquinariasImportModal({ existing,onClose,initialSheet,initialFormat='argentina',onComplete,draft,onCheckpoint,onSaveDraft }: { existing:Maquinaria[]; onClose:()=>void;initialSheet?:PreparedSheet;initialFormat?:NumberFormat;onComplete?:(count:number)=>void } & ImportDraftProps) {
  const client=useQueryClient();
  const {owner,fields:fieldQuery}=useImportRelations();
  const campos=fieldQuery.data??[];
  const attempt=useRef<ImportAttempt|null>(draftValue(draft,'attempt',null));
  const inFlight=useRef(false);
  const lastRequest=useRef<{payload:CreateMaquinariaDto[];key:string;confirmed:boolean;source?:ImportSource}|null>(draftValue(draft,'lastRequest',null));
  const [uncertain,setUncertain]=useState(draftValue(draft,'uncertain',false));
  const [confirmedMatches,setConfirmedMatches]=useState(false);
  const [fieldAssignments,setFieldAssignments]=useState<Record<string,string>>(draftValue(draft,'fieldAssignments',{}));
  const [prepared,setPrepared]=useState<PreparedSheet|null>(draftValue(draft,'prepared',initialSheet??null));
  const [mapping,setMapping]=useState<Partial<Record<Key,string>>>(draftValue(draft,'mapping',()=>initialSheet?suggestColumns(initialSheet.columns,fields).mapping:{}));
  const [format,setFormat]=useState<NumberFormat>(draftValue(draft,'format',initialFormat));
  const [ambiguous,setAmbiguous]=useState<string[]>(draftValue(draft,'ambiguous',()=>initialSheet?suggestColumns(initialSheet.columns,fields).ambiguous:[]));
  const [reviewed,setReviewed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState<number|null>(draftValue(draft,'done',null));
  const [edits,setEdits]=useState<ImportEdits>(draftValue(draft,'edits',{}));
  const [excluded,setExcluded]=useState<Record<number,boolean>>(draftValue(draft,'excluded',{}));
  function snapshot(overrides:Record<string,unknown>={}) { return {prepared,mapping,format,ambiguous,edits,excluded,fieldAssignments,done,uncertain,attempt:attempt.current,lastRequest:lastRequest.current,...overrides}; }

  const data=useMemo(()=>overlayEdits((prepared?.rows??[]).map(row=>Object.fromEntries(fields.map(field=>[field.id,mappedValue(row,mapping[field.id],field.kind??'text',format)])) as Record<Key,string>),edits),[prepared,mapping,format,edits]);
  const included=data.map((row,index)=>({row,index})).filter(({index})=>!excluded[index]);
  const duplicateMapping=new Set(Object.values(mapping).filter(Boolean)).size!==Object.values(mapping).filter(Boolean).length;
  function reset() { setPrepared(null);setMapping({});setReviewed(false);setDone(null);setAmbiguous([]);setEdits({});setExcluded({});setFieldAssignments({});setConfirmedMatches(false);attempt.current=null;lastRequest.current=null;setUncertain(false); }
  function campoElegido(name:string) {
    if(fieldAssignments[name]!==undefined)return fieldAssignments[name];
    if(!name.trim())return '';
    const matches=campos.filter(campo=>norm(campo.nombre)===norm(name));
    return matches.length===1?String(matches[0].id):undefined;
  }
  function useSheet(sheet:PreparedSheet,numberFormat:NumberFormat) {
    const suggestions=suggestColumns(sheet.columns,fields);
    setPrepared(sheet);setMapping(suggestions.mapping);setFormat(numberFormat);setAmbiguous(suggestions.ambiguous);setReviewed(false);
  }
  function problem(row:Record<Key,string>,index:number) {
    for(const [field,column] of Object.entries(mapping)) if(edits[index]?.[field]===undefined && column && prepared?.cellIssues[index]?.[column]) return prepared.cellIssues[index][column];
    if(!row.nombre)return 'Falta nombre';
    if(!enumValue(row.tipo,types))return 'Tipo no reconocido';
    if(!confirmedMatches && (included.filter(({row:item})=>norm(item.nombre)===norm(row.nombre)).length>1 || existing.some(item=>norm(item.nombre)===norm(row.nombre))))return 'Posible coincidencia de nombre; revisá y confirmá si es otro equipo';
    if(row.campo && campoElegido(row.campo)===undefined)return 'Campo sin resolver; elegí uno existente o dejalo sin asignar explícitamente';
    if(campoElegido(row.campo) && !campos.some(campo=>String(campo.id)===campoElegido(row.campo)))return 'Campo no disponible';
    if(row.patente && (existing.some(item=>item.patente && norm(item.patente)===norm(row.patente)) || included.filter(({row:item})=>norm(item.patente)===norm(row.patente)).length>1))return 'Patente repetida o ya registrada';
    if(row.anio && (!Number.isInteger(Number(row.anio))||Number(row.anio)<1900||Number(row.anio)>new Date().getFullYear()+1))return 'Año inválido';
    if(row.horasUso && (!Number.isFinite(Number(row.horasUso))||Number(row.horasUso)<0))return 'Horas de uso inválidas';
    if(row.estado && !enumValue(row.estado,states))return 'Estado no reconocido';
    for(const date of [row.seguroVencimiento,row.vtvVencimiento])if(date) { try { importDate(date); } catch { return 'Fecha inválida; revisá su formato'; } }
    return '';
  }
  async function submit(retryOriginal=false) {
    if(inFlight.current)return;
    if(!retryOriginal&&(!reviewed||duplicateMapping||!included.length||included.some(({row,index})=>problem(row,index))))return;
    const payload:CreateMaquinariaDto[]=included.map(({row})=>({
      nombre:row.nombre,tipo:enumValue(row.tipo,types) as CreateMaquinariaDto['tipo'],marca:row.marca||undefined,modelo:row.modelo||undefined,
      anio:row.anio?Number(row.anio):undefined,patente:row.patente||undefined,estado:row.estado?enumValue(row.estado,states) as CreateMaquinariaDto['estado']:undefined,
      horasUso:row.horasUso?Number(row.horasUso):undefined,seguroVencimiento:row.seguroVencimiento?importDate(row.seguroVencimiento):undefined,vtvVencimiento:row.vtvVencimiento?importDate(row.vtvVencimiento):undefined,observaciones:row.observaciones||undefined,
      campoId:Number(campoElegido(row.campo))||undefined,
    }));
    setBusy(true);
    inFlight.current=true;
    try {
      let request=retryOriginal?lastRequest.current:null;
      if(!request){attempt.current=await importAttempt(attempt.current,{maquinarias:payload,confirmarCoincidencias:confirmedMatches});request={payload,key:attempt.current.key,confirmed:confirmedMatches,source:importSource(prepared,excluded)};lastRequest.current=request;}
      if(!retryOriginal)await ensureImportQuota('maquinarias',request.payload.map(row=>({...row})));
      await onCheckpoint?.(snapshot({uncertain:true}));
      const response=await maquinariasApi.importar(request.payload,{idempotencyKey:request.key,confirmarCoincidencias:request.confirmed,origenImportacion:request.source});
      setDone(response.importados);setUncertain(false);onComplete?.(response.importados);await client.invalidateQueries({queryKey:['maquinarias']});toast.success('Maquinarias importadas.');
      await onCheckpoint?.(snapshot({done:response.importados,uncertain:false})).catch(()=>undefined);
    }
    catch(cause) { if(isRevertedImportError(cause)){if(lastRequest.current)forgetImportAttempt(lastRequest.current.key);attempt.current=null;lastRequest.current=null;setReviewed(false);}const status=(cause as {response?:{status?:number}})?.response?.status;setUncertain(!status||status>=500);await onCheckpoint?.(snapshot({uncertain:!status||status>=500,lastError:cause instanceof Error?cause.message:'Revisá la confirmación anterior.'})).catch(()=>undefined);toast.error(getErrorMessage(cause,'No se confirmó la respuesta. Usá Reintentar confirmación original.')); }
    finally { setBusy(false);inFlight.current=false; }
  }
  return <div role="dialog" aria-modal="true" aria-label="Importar maquinarias" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3">
    <section className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
      <header className="flex justify-between gap-3 border-b border-slate-300 p-5 dark:border-slate-600"><div><h2 className="text-xl font-bold">Importar maquinarias</h2><p className="text-sm">Cargá tus propios encabezados. Los mantenimientos y gastos siguen separados.</p></div><button disabled={busy} type="button" onClick={onClose}>Cerrar</button></header>
      <main className="overflow-auto p-5">
        <ImportDraftSave disabled={busy} snapshot={snapshot} save={onSaveDraft}/>
        {done===null&&<ImportQuotaPreview mode="maquinarias" rows={included.map(({row})=>({...row}))}/>}
        <fieldset disabled={busy||uncertain}>
        {initialSheet?<p className="mb-3 text-sm">Hoja del centro de importación: {initialSheet.origen?.archivo} · {initialSheet.origen?.hoja}. Revisá las columnas antes de confirmar.</p>:<WorkbookImportInput fields={fields} disabled={busy||done!==null} onReset={reset} onPrepared={useSheet}/>}
        {prepared&&done===null&&<><ImportRelationManager kind="CAMPO" names={[...new Set(data.map(row=>row.campo).filter(Boolean))]} options={campos} owner={owner} disabled={busy} valueFor={campoElegido} onAssign={(name,id)=>setFieldAssignments(current=>({...current,[name]:id}))} onCreated={async(record,name)=>{await fieldQuery.refetch();if(name)setFieldAssignments(current=>({...current,[name]:String(record.id)}));}}/>
          {fieldQuery.isError&&<p role="alert" className="text-red-700 dark:text-red-300">No pudimos verificar los campos. No confirmes relaciones sin revisar tus accesos.</p>}
          <label className="my-3 flex gap-2 text-sm"><input disabled={busy} type="checkbox" checked={confirmedMatches} onChange={event=>setConfirmedMatches(event.target.checked)}/>Revisé nombres repetidos: son equipos nuevos distintos. No se actualizará ningún equipo existente.</label>
          {existing.filter(item=>data.some(row=>norm(row.nombre)===norm(item.nombre))).map(item=><p key={item.id} className="text-sm text-amber-800 dark:text-amber-200">Coincidencia posible: {item.nombre} · {item.tipo} · {item.marca} {item.modelo} · patente {item.patente||'no informada'}</p>)}
        </>}
        {done!==null?<p role="status" className="p-8 text-center font-semibold">Se importaron {done} maquinarias.</p>:prepared&&<>
          {ambiguous.length>0&&<p className="my-3 text-sm text-amber-800 dark:text-amber-200">Revisá manualmente estas correspondencias: {ambiguous.map(id=>fields.find(field=>field.id===id)?.label).join(', ')}.</p>}
          <div className="my-4 grid gap-3 sm:grid-cols-3">{fields.map(field=><label key={field.id} className="text-sm">{field.label}{field.required?' *':' (opcional)'}<select disabled={busy} className="input mt-1 w-full" value={mapping[field.id]??''} onChange={event=>{setReviewed(false);setConfirmedMatches(false);setEdits({});setFieldAssignments({});setMapping(current=>({...current,[field.id]:event.target.value||undefined}));}}><option value="">No importar</option>{prepared.headers.map(header=><option key={header}>{header}</option>)}</select></label>)}</div>
          <label className="my-3 flex gap-2 text-sm"><input disabled={busy} type="checkbox" checked={reviewed} onChange={event=>setReviewed(event.target.checked)}/>Revisé las columnas y las que decidí no importar.</label>
          {duplicateMapping&&<p role="alert" className="text-red-700 dark:text-red-300">No uses una columna para más de un campo.</p>}
        </>}
        {prepared&&<ImportRowEditor compact quotaMode="maquinarias" quotaRows={data.map(row=>({...row}))} rows={data} fields={fields.map(field=>({id:field.id,label:field.label,optional:!field.required}))} sourceRows={prepared.sourceRows} excluded={excluded} edits={edits} disabled={busy||done!==null} completed={done!==null} downloadDisabled={busy} onEdits={value=>{setEdits(value);setConfirmedMatches(false);}} onExcluded={setExcluded} issue={(row,index)=>problem(row as Record<Key,string>,index)} exportExtras={index=>({campo:campos.find(campo=>String(campo.id)===campoElegido(data[index].campo))?.nombre??(campoElegido(data[index].campo)===''?'':data[index].campo)})}/>}
        </fieldset>
        {uncertain&&<p role="alert" className="my-3 text-amber-800 dark:text-amber-200">La respuesta quedó sin confirmar. Las ediciones están pausadas. <button disabled={busy} type="button" className="font-semibold underline" onClick={()=>void submit(true)}>Reintentar confirmación original</button></p>}
      </main>
      <footer className="flex justify-end gap-2 border-t border-slate-300 p-4 dark:border-slate-600"><button disabled={busy} type="button" onClick={onClose} className="rounded-lg border px-4 py-2">{done===null?'Cancelar':'Listo'}</button>{included.length>0&&done===null&&<button disabled={uncertain||busy||!reviewed||duplicateMapping||included.some(({row,index})=>Boolean(problem(row,index)))} onClick={()=>void submit()} className="rounded-lg bg-emerald-700 px-4 py-2 text-white disabled:opacity-50">{busy?'Importando…':'Confirmar '+included.length+' maquinarias'}</button>}</footer>
    </section>
  </div>;
}
