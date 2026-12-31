import { draftValue } from '../../lib/importDraft';
import type { ImportDraftProps } from '../../lib/importDraft';
import ImportDraftSave from './ImportDraftSave';
import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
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
import { domainValueProblems, campaignPeriodProblems, campaignImportChoices, domainRelationProblems, sowingImportIssues, applyDomainDefaults, choiceLabel, domainImportLimit, domainImportWarnings, domainRowKey, domainSpecs, prepareDomainRow } from '../../lib/domainImport';
import type { DomainContext, DomainImportMode, ImportChoice } from '../../lib/domainImport';
import { importDomainRows } from '../../api/domain-import.api';
import { getErrorMessage } from '../../lib/errorMessage';
import { ensureImportQuota } from '../../api/import-quota.api';
import ImportQuotaPreview from './ImportQuotaPreview';
import ImportCatalogPreparation from './ImportCatalogPreparation';
import { useAuthStore } from '../../store/auth.store';
import { campaniasApi } from '../../api/campanias.api';

export default function DomainImportModal({mode:initialMode,context={},targetId,onClose,onComplete,onImport,loading=false,contextError,onRefreshContext,initialSheet,initialFormat='argentina',defaultValues,draft,onCheckpoint,onSaveDraft}:{mode:DomainImportMode;context?:DomainContext;targetId?:number;onClose:()=>void;onComplete?:(count:number)=>void|Promise<void>;onImport?:(rows:Record<string,unknown>[],key:string,source?:ImportSource)=>Promise<{importados:number}>;loading?:boolean;contextError?:string;onRefreshContext?:()=>Promise<unknown>;initialSheet?:PreparedSheet;initialFormat?:NumberFormat;defaultValues?:Record<string,string>} & ImportDraftProps) {
  const {orgId}=useParams();
  const user=useAuthStore(state=>state.usuario);
  const pro=useAuthStore(state=>state.isPro());
  const owner=user?.organizaciones?.some(item=>item.id===Number(orgId)&&item.propietarioId===user.id)??false;
  const sowing=initialMode==='siembras'||initialMode==='siembras-historicas';
  const [mode,setMode]=useState<DomainImportMode>(()=>sowing&&['siembras','siembras-historicas'].includes(String(draft?.importMode))?draft!.importMode as DomainImportMode:sowing&&owner?'siembras-historicas':initialMode);
  const [catalogs,setCatalogs]=useState<Record<string,ImportChoice[]>>({});
  const spec=domainSpecs[mode];
  const client=useQueryClient();
  const choices=Object.fromEntries([...new Set([...Object.keys(context.choices??{}),...Object.keys(catalogs)])].map(key=>{const items=[...(context.choices?.[key]??[]),...(catalogs[key]??[])];return [key,key==='campania'?campaignImportChoices(items):items];}));
  const resolvedContext={...context,choices};
  const [sheet,setSheet]=useState<PreparedSheet|null>(draftValue(draft,'sheet',initialSheet??null));
  const [mapping,setMapping]=useState<Partial<Record<string,string>>>(draftValue(draft,'mapping',()=>initialSheet?suggestColumns(initialSheet.columns,spec.fields).mapping:{}));
  const [format,setFormat]=useState<NumberFormat>(draftValue(draft,'format',initialFormat));
  const [edits,setEdits]=useState<ImportEdits>(draftValue(draft,'edits',{}));
  const [excluded,setExcluded]=useState<Record<number,boolean>>(draftValue(draft,'excluded',{}));
  const [busy,setBusy]=useState(false);
  const [uncertain,setUncertain]=useState(draftValue(draft,'uncertain',false));
  const [error,setError]=useState('');
  const [done,setDone]=useState<number|null>(draftValue(draft,'done',null));
  const [showRows,setShowRows]=useState(false);
  const [campaignBusy,setCampaignBusy]=useState<number|null>(null);
  const [scope,setScope]=useState<'empty'|'included'>('empty');
  const attempt=useRef<ImportAttempt|null>(draftValue(draft,'attempt',null));
  const inFlight=useRef(false);
  const lastRequest=useRef<{payload:Record<string,unknown>[];key:string;source?:ImportSource}|null>(draftValue(draft,'lastRequest',null));
  function snapshot(overrides:Record<string,unknown>={}) { return {importMode:mode,sheet,mapping,format,edits,excluded,uncertain,done,targetId,attempt:attempt.current,lastRequest:lastRequest.current,...overrides}; }

  const data=overlayEdits((sheet?.rows??[]).map(row=>applyDomainDefaults(Object.fromEntries(spec.fields.map(item=>[item.id,mappedValue(row,mapping[item.id],item.kind==='integer'?'number':item.kind??'text',format)])),mapping,defaultValues)),edits);
  const prepared=data.map((row,index)=>{
    try {
      for(const item of spec.fields){const source=mapping[item.id];if(edits[index]?.[item.id]===undefined&&source&&sheet?.cellIssues[index]?.[source])throw Error(sheet.cellIssues[index][source]);}
      return {payload:prepareDomainRow(mode,row,resolvedContext),error:''};
    }catch(cause){return {payload:null,error:cause instanceof Error?cause.message:'Revisá la fila.'};}
  });
  const relationProblems=loading?[]:domainRelationProblems(mode,data,resolvedContext,excluded);
  const valueProblems=loading?[]:domainValueProblems(mode,data,excluded);
  const periodProblems=loading?[]:campaignPeriodProblems(mode,data,resolvedContext,excluded);
  const sowingProblems=sowingImportIssues(mode,data,resolvedContext,excluded);
  const keys=new Map<string,number>();
  prepared.forEach((row,index)=>{if(!excluded[index]&&row.payload){const key=domainRowKey(mode,row.payload);keys.set(key,(keys.get(key)??0)+1);}});
  function issue(_row:Record<string,string>,index:number):string {
    const row=prepared[index];
    if(loading)return 'Verificando registros de destino…';
    const relation=relationProblems.find(problem=>problem.rows.includes(index));
    if(relation)return 'Relación pendiente: '+relation.field.label;
    if(row?.error)return row.error;
    if(sowingProblems[index])return sowingProblems[index];
    if(row?.payload&&(keys.get(domainRowKey(mode,row.payload))??0)>1)return 'Registro repetido en la planilla. Excluí la copia.';
    return '';
  }
  const included=prepared.flatMap((row,index)=>excluded[index]?[]:[{...row,index}]);
  const rowLimit=domainImportLimit(mode);
  const overLimit=included.length>rowLimit;
  const warnings=domainImportWarnings(mode,included.map(row=>data[row.index]));
  const duplicateMapping=Object.values(mapping).filter(Boolean).length!==new Set(Object.values(mapping).filter(Boolean)).size;
  function reset(){setSheet(null);setMapping({});setEdits({});setExcluded({});setError('');setDone(null);setUncertain(false);attempt.current=null;lastRequest.current=null;}
  async function submit(retry=false){
    if(inFlight.current)return;
    if(!retry&&(duplicateMapping||!included.length||overLimit||loading||included.some(row=>issue(data[row.index],row.index))))return;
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
    }catch(cause){if(isRevertedImportError(cause)){if(lastRequest.current)forgetImportAttempt(lastRequest.current.key);attempt.current=null;lastRequest.current=null;}const status=(cause as {response?:{status?:number}})?.response?.status;setUncertain(!status||status>=500);await onCheckpoint?.(snapshot({uncertain:!status||status>=500,lastError:cause instanceof Error?cause.message:'Revisá la confirmación anterior.'})).catch(()=>undefined);setError(getErrorMessage(cause,'No se confirmó la respuesta. Reintentá la solicitud original.'));}
    finally{inFlight.current=false;setBusy(false);}
  }

  function assignRows(indices:number[],field:string,value:string){
    setEdits(current=>{const next={...current};indices.forEach(index=>{next[index]={...next[index],[field]:value};});return next;});
  }
  function changeSowingMode(next:DomainImportMode){
    setMode(next);setError('');attempt.current=null;lastRequest.current=null;
    if(sheet){const suggested=suggestColumns(sheet.columns,domainSpecs[next].fields).mapping;setMapping(current=>Object.fromEntries(domainSpecs[next].fields.map(field=>[field.id,Object.hasOwn(current,field.id)?current[field.id]:suggested[field.id]])));}
  }
  const pendingCount=included.filter(row=>Boolean(issue(data[row.index],row.index))).length;
  const readyCount=included.length-pendingCount;
  const button='min-h-10 rounded-lg border border-slate-400 px-3 py-2 text-sm font-semibold disabled:opacity-50 dark:border-slate-500';

  const visibleIssues=[...new Set(included.filter(row=>issue(data[row.index],row.index)&&!relationProblems.some(problem=>problem.rows.includes(row.index))&&!valueProblems.some(problem=>problem.rows.includes(row.index))&&!periodProblems.some(problem=>problem.rows.includes(row.index))&&!sowingProblems[row.index]).map(row=>issue(data[row.index],row.index)))];
  async function widenCampaign(problem:ReturnType<typeof campaignPeriodProblems>[number]){
    if(!owner||!pro||campaignBusy!==null)return;
    if(!window.confirm('Se ampliarán las fechas de la campaña «'+problem.campaign.nombre+'» para incluir estos registros, desde '+problem.fechaInicio+(problem.fechaFin?' hasta '+problem.fechaFin:'')+'. No se modificarán siembras ni gastos. Este cambio se conserva aunque canceles la importación. ¿Confirmar?'))return;
    setCampaignBusy(problem.campaign.id);setError('');
    try{
      const updated=await campaniasApi.ampliarPeriodo(problem.campaign.id,{fechaInicio:problem.fechaInicio,...(problem.fechaFin?{fechaFin:problem.fechaFin}:{})});
      const choice={...problem.campaign,date:updated.fechaInicio,endDate:updated.fechaFin};
      setCatalogs(current=>({...current,campania:[...(current.campania??[]).filter(item=>item.id!==choice.id),choice]}));
      await client.invalidateQueries({queryKey:['campanias']});
    }catch(cause){setError(getErrorMessage(cause,'No se pudo actualizar la campaña. No se importó ningún registro.'));}
    finally{setCampaignBusy(null);}
  }
  return <div role="dialog" aria-modal="true" aria-label={'Importar '+spec.title} className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3">
    <section className={'flex max-h-[92vh] w-full flex-col rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 '+(showRows?'max-w-6xl':'max-w-3xl')}>
      <header className="flex items-start justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-700"><h2 className="text-lg font-bold">Importar {spec.title}</h2><button disabled={busy||campaignBusy!==null} type="button" onClick={onClose} className={button}>Cerrar</button></header>
      <main className="overflow-y-auto p-4">
        <fieldset disabled={busy||campaignBusy!==null||uncertain||done!==null} className="space-y-3">
          {!initialSheet&&!sheet&&<WorkbookImportInput fields={spec.fields} disabled={busy||done!==null} onReset={reset} onPrepared={(preparedSheet,numberFormat)=>{setSheet(preparedSheet);setFormat(numberFormat);setMapping(suggestColumns(preparedSheet.columns,spec.fields).mapping);}}/>}
          {sheet&&<>
            <p role="status" className="text-sm"><strong>{data.length} registros</strong> · {readyCount} listos · {pendingCount} por revisar{Object.values(excluded).filter(Boolean).length?' · '+Object.values(excluded).filter(Boolean).length+' excluidos':''}</p>
            {defaultValues&&<p className="text-sm">Destino: {Object.values(defaultValues).join(' · ')}.</p>}
            {sowing&&mode==='siembras'&&owner&&<button type="button" className={button} onClick={()=>changeSowingMode('siembras-historicas')}>Usar los estados de la planilla (actuales y anteriores)</button>}
            {Object.keys(sowingProblems).length>0&&<p role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">{Object.values(sowingProblems)[0]}</p>}
            {periodProblems.map(problem=><article key={problem.campaign.id} className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100"><p><strong>{problem.campaign.nombre}</strong>: las fechas de {problem.rows.length} siembras quedan fuera del período configurado.</p><div className="mt-2 flex flex-wrap gap-2">{owner&&<button type="button" className={button} onClick={()=>void widenCampaign(problem)}>{campaignBusy===problem.campaign.id?'Actualizando…':'Ampliar fechas para incluirlas'}</button>}<button type="button" className={button} onClick={()=>assignRows(problem.rows,'campania','')}>Importar estas filas sin campaña</button></div></article>)}
            {relationProblems.map(problem=><article key={problem.key} className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100"><label className="block font-semibold">{problem.field.label}{problem.value?' «'+problem.value+'»':''} · {problem.rows.length} filas<select aria-label={'Resolver '+problem.field.label+' '+(problem.value||'vacío')} className="input mt-2 w-full" value="" onChange={event=>{if(event.target.value)assignRows(problem.rows,problem.field.id,event.target.value);}}><option value="">{problem.ambiguous?'Hay varias coincidencias: elegí una':'Elegir un registro existente'}</option>{problem.options.map(choice=><option key={choiceLabel(choice)} value={choiceLabel(choice)}>{choiceLabel(choice)}</option>)}</select></label>
              {!problem.field.required&&<button type="button" className={'mt-2 '+button} onClick={()=>assignRows(problem.rows,problem.field.id,'')}>Importar sin {problem.field.label.toLocaleLowerCase()}</button>}
              {owner&&!problem.ambiguous&&problem.value&&['cultivo','campania'].includes(problem.field.id)&&(problem.field.id!=='campania'||pro)&&<ImportCatalogPreparation initialKind={problem.field.id} initialName={problem.value} onCreated={async(created,kind)=>{const choice={id:created.id,nombre:created.nombre,date:created.fechaInicio,endDate:created.fechaFin};setCatalogs(current=>({...current,[kind]:[...(current[kind]??[]),choice]}));assignRows(problem.rows,problem.field.id,choiceLabel(choice));await client.invalidateQueries({queryKey:[kind==='cultivo'?'cultivos':'campanias']});}}/>}
              {problem.field.id==='campania'&&!pro&&<p className="mt-2 text-sm">Las campañas requieren Pro. Podés importar estas siembras sin asociar una campaña.</p>}
            </article>)}
            {valueProblems.map(problem=><label key={problem.key} className="block rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">{problem.field.label}{problem.value?' «'+problem.value+'»':' sin completar'} · {problem.rows.length} filas<select aria-label={'Completar '+problem.field.label+' '+(problem.value||'vacío')} className="input mt-2 w-full" value="" onChange={event=>{if(event.target.value)assignRows(problem.rows,problem.field.id,event.target.value);}}><option value="">Elegir y aplicar a estas filas</option>{problem.field.values?.map(value=><option key={value} value={value}>{value==='EN_CURSO'?'Sembrada / en curso':value==='COSECHADA'?'Cosechada':value==='PERDIDA'?'Perdida':value}</option>)}</select></label>)}
            {visibleIssues.length>0&&!loading&&<aside role="alert" className="rounded-xl border border-amber-400 p-3 text-sm"><p>{visibleIssues.slice(0,3).join(' · ')}</p><button type="button" className={'mt-2 '+button} onClick={()=>setShowRows(true)}>Revisar filas</button></aside>}
            <details className="rounded-xl border border-slate-300 p-3 dark:border-slate-600"><summary className="cursor-pointer text-sm font-semibold">Más opciones</summary>
              <div className="my-3 grid gap-3 sm:grid-cols-3">{spec.fields.map(item=><label key={item.id} className="text-sm">{item.label}{item.required?' *':' (opcional)'}<select className="input mt-1 w-full" value={mapping[item.id]??''} onChange={event=>{setMapping(current=>({...current,[item.id]:event.target.value||undefined}));setEdits({});}}><option value="">No importar columna</option>{sheet.headers.map(header=><option key={header}>{header}</option>)}</select></label>)}</div>
              {duplicateMapping&&<p role="alert">No asignes una columna a más de un dato.</p>}
              <p className="text-xs">Columnas no importadas: {sheet.headers.filter(header=>!Object.values(mapping).includes(header)).join(', ')||'ninguna'}.</p>
              <details className="my-3"><summary className="cursor-pointer text-sm">Asignar un destino a varias filas</summary><select aria-label="Aplicar asignación a" className="input my-2 w-full" value={scope} onChange={event=>setScope(event.target.value as typeof scope)}><option value="empty">Solo campos vacíos</option><option value="included">Todas las filas incluidas</option></select>{spec.fields.filter(item=>item.relation).map(item=><label key={item.id} className="block text-sm">{item.label}<select aria-label={'Asignar '+item.label} className="input mt-1 w-full" value="" onChange={event=>{if(event.target.value)setEdits(bulkImportEdit(data,excluded,edits,item.id,event.target.value,scope,''));}}><option value="">Elegir y aplicar</option>{(resolvedContext.choices?.[item.id]??[]).map(choice=><option key={choiceLabel(choice)} value={choiceLabel(choice)}>{choiceLabel(choice)}</option>)}</select></label>)}</details>
              <p className="my-2 text-xs">{spec.note} Hasta {rowLimit} registros por confirmación.</p>
              {!initialSheet&&<button type="button" className={button} onClick={reset}>Cambiar archivo</button>}
            </details>
          </>}
        </fieldset>
        <ImportDraftSave disabled={busy||campaignBusy!==null} snapshot={snapshot} save={onSaveDraft}/>
        {sheet&&<details open={showRows} onToggle={event=>setShowRows(event.currentTarget.open)} className="my-3"><summary className="cursor-pointer text-sm font-semibold">Ver registros ({data.length})</summary><ImportRowEditor compact quotaMode={mode} quotaRows={prepared.map(row=>row.payload)} rows={data} fields={spec.fields.map(item=>({id:item.id,label:item.label,optional:!item.required}))} sourceRows={sheet.sourceRows} excluded={excluded} edits={edits} disabled={busy||uncertain||done!==null||campaignBusy!==null} completed={done!==null} downloadDisabled={busy} onEdits={setEdits} onExcluded={setExcluded} issue={issue}/></details>}
        {overLimit&&done===null&&<p role="alert" className="my-3 text-sm text-red-800 dark:text-red-200">El máximo es {rowLimit}. Excluí las filas restantes para continuar.</p>}
        {done===null&&warnings.map(warning=><p key={warning} role="status" className="my-3 rounded-lg border border-amber-400 p-3 text-sm">{warning}</p>)}
        {done===null&&sheet&&<ImportQuotaPreview compact mode={mode} rows={included.filter(row=>row.payload&&!issue(data[row.index],row.index)).map(row=>row.payload!)}/>}
        {contextError&&<p role="alert" className="my-3 text-sm text-red-800 dark:text-red-200">{contextError}{onRefreshContext&&<button type="button" className={button} onClick={()=>void onRefreshContext()}>Reintentar consulta</button>}</p>}
        {loading&&!contextError&&<p role="status" className="my-3 text-sm">Verificando los registros de destino…</p>}
        {error&&<p role="alert" className="my-3 rounded-lg border border-red-400 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-100">{error}</p>}
        {uncertain&&done===null&&<p className="my-3 text-sm">La respuesta quedó sin confirmar. <button disabled={busy} type="button" className="font-semibold underline" onClick={()=>void submit(true)}>Reintentar confirmación original</button></p>}
        {done!==null&&<p role="status" className="my-3 rounded-xl border border-emerald-400 bg-emerald-50 p-3 font-semibold text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100">Se importaron {done} registros. {Object.values(excluded).filter(Boolean).length} quedaron excluidos.</p>}
      </main>
      <footer className="flex items-center justify-end gap-3 border-t border-slate-200 p-4 dark:border-slate-700">{done!==null?<button type="button" onClick={onClose} className={button}>Listo</button>:sheet&&<><span className="text-sm">{pendingCount?pendingCount+' pendientes':included.length+' registros listos para guardar'}</span><button disabled={busy||campaignBusy!==null||uncertain||loading||duplicateMapping||!included.length||overLimit||included.some(row=>Boolean(issue(data[row.index],row.index)))} type="button" onClick={()=>void submit()} className="min-h-11 rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy?'Importando…':'Confirmar '+included.length+' registros'}</button></>}</footer>
    </section>
  </div>;
}
