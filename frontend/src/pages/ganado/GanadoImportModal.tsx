import { draftValue } from '../../lib/importDraft';
import type { ImportDraftProps } from '../../lib/importDraft';
import ImportDraftSave from '../../components/ui/ImportDraftSave';
import { useMemo, useRef, useState } from 'react';
import { importSource } from '../../lib/importSource';
import { hasAnimalIdentity } from '../../lib/animalIdentity';
import type { ImportSource } from '../../lib/importSource';
import { importAttempt, forgetImportAttempt, isRevertedImportError } from '../../lib/importAttempt';
import type { ImportAttempt } from '../../lib/importAttempt';
import ImportRelationManager from '../../components/ui/ImportRelationManager';
import { useImportRelations } from '../../hooks/useImportRelations';
import { useQueryClient } from '@tanstack/react-query';
import WorkbookImportInput from '../../components/ui/WorkbookImportInput';
import { importDate, mappedValue, suggestColumns } from '../../lib/flexibleImport';
import ImportRowEditor from '../../components/ui/ImportRowEditor';
import type { ImportEdits } from '../../lib/importEdits';
import type { NumberFormat, PreparedSheet } from '../../lib/flexibleImport';
import { X } from 'lucide-react';
import type { Animal, LoteGanadero, CreateAnimalDto } from '../../api/types';
import { ganadoApi } from '../../api/ganado.api';
import toast from 'react-hot-toast';
import { ensureImportQuota } from '../../api/import-quota.api';
import ImportQuotaPreview from '../../components/ui/ImportQuotaPreview';

import { animalImportFields as CAMPOS } from '../../lib/importFields';
import type { AnimalImportKey as CampoImportacion } from '../../lib/importFields';
type Fila = Record<string, unknown>;

const ESPECIE_ALIASES: Record<string, string> = { bovina: 'BOVINO', vacuno: 'BOVINO', vacunos: 'BOVINO', porcino: 'PORCINO', equino: 'EQUINO', ovino: 'OVINO', caprino: 'CAPRINO', aviar: 'AVIAR', gallina: 'AVIAR' };
const SEXO_ALIASES: Record<string, string> = { macho: 'MACHO', hembra: 'HEMBRA', m: 'MACHO', h: 'HEMBRA', f: 'HEMBRA' };

function normalizar(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[_-]+/g, ' ');
}

function enumValor(raw: string, aliases: Record<string, string>) {
  const key = normalizar(raw).replace(/\s/g, '');
  return aliases[key] ?? raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, '_');
}

export default function GanadoImportModal({ onClose, animales, lotes, initialSheet, initialFormat='argentina', onComplete,draft,onCheckpoint,onSaveDraft }: { onClose: () => void; animales: Animal[]; lotes: LoteGanadero[]; initialSheet?:PreparedSheet; initialFormat?:NumberFormat; onComplete?:(count:number)=>void } & ImportDraftProps) {
  const queryClient = useQueryClient();
  const {owner}=useImportRelations();
  const attempt=useRef<ImportAttempt|null>(draftValue(draft,'attempt',null));
  const inFlight=useRef(false);
  const lastRequest=useRef<{payload:CreateAnimalDto[];key:string;confirmed:boolean;source?:ImportSource}|null>(draftValue(draft,'lastRequest',null));
  const [uncertain,setUncertain]=useState(draftValue(draft,'uncertain',false));
  const [confirmedMatches,setConfirmedMatches]=useState(false);
  const [headers, setHeaders] = useState<string[]>(draftValue(draft,'headers',initialSheet?.headers??[]));
  const [rows, setRows] = useState<Fila[]>(draftValue(draft,'rows',initialSheet?.rows??[]));
  const [mapping, setMapping] = useState<Partial<Record<CampoImportacion, string>>>(draftValue(draft,'mapping',()=>initialSheet?suggestColumns(initialSheet.columns,CAMPOS).mapping:{}));
  const [prepared, setPrepared] = useState<PreparedSheet | null>(draftValue(draft,'prepared',initialSheet??null));
  const [numberFormat, setNumberFormat] = useState<NumberFormat>(draftValue(draft,'numberFormat',initialFormat));
  const [ambiguous, setAmbiguous] = useState<string[]>(draftValue(draft,'ambiguous',()=>initialSheet?suggestColumns(initialSheet.columns,CAMPOS).ambiguous:[]));
  const [mappingReviewed, setMappingReviewed] = useState(false);
  const [edits,setEdits] = useState<ImportEdits>(draftValue(draft,'edits',{}));
  const [loteGeneral, setLoteGeneral] = useState(draftValue(draft,'loteGeneral','auto'));
  const [lotePorFila, setLotePorFila] = useState<Record<number, string>>(draftValue(draft,'lotePorFila',{}));
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState<number | null>(draftValue(draft,'resultado',null));
  const [excluidas, setExcluidas] = useState<Record<number, boolean>>(draftValue(draft,'excluidas',{}));

  function snapshot(overrides:Record<string,unknown>={}) { return {headers,rows,mapping,prepared,numberFormat,ambiguous,edits,loteGeneral,lotePorFila,resultado,excluidas,uncertain,attempt:attempt.current,lastRequest:lastRequest.current,...overrides}; }

  const listos = useMemo(() => rows.map((row,index) => ({
    nombre: mappedValue(row, mapping.nombre,'text',numberFormat),
    caravana: mappedValue(row, mapping.caravana,'text',numberFormat),
    especie: mappedValue(row, mapping.especie,'text',numberFormat),
    sexo: mappedValue(row, mapping.sexo,'text',numberFormat),
    categoria: mappedValue(row, mapping.categoria,'text',numberFormat),
    peso: mappedValue(row, mapping.peso,'number',numberFormat),
    fechaNacimiento: mappedValue(row, mapping.fechaNacimiento,'date',numberFormat),
    observaciones: mappedValue(row, mapping.observaciones,'text',numberFormat),
    lote: mappedValue(row, mapping.lote,'text',numberFormat),
    ...edits[index],
  })), [rows, mapping, numberFormat, edits]);
  const caravanasExistentes = useMemo(() => new Set(animales.map((animal) => animal.caravana?.trim().toLocaleLowerCase()).filter(Boolean)), [animales]);
  const repetidasEnArchivo = useMemo(() => {
    const contadores = new Map<string, number>();
    listos.forEach((row,index) => { const key = row.caravana.trim().toLocaleLowerCase(); if (key && !excluidas[index]) contadores.set(key, (contadores.get(key) ?? 0) + 1); });
    return contadores;
  }, [listos, excluidas]);
  const gruposDeLote = useMemo(() => [...new Set(listos.map((row) => row.lote.trim()).filter(Boolean))], [listos]);
  const filasIncluidas = listos.map((row, index) => ({ row, index })).filter(({ index }) => !excluidas[index]);

  function loteElegido(row: (typeof listos)[number], index: number) {
    if (lotePorFila[index] !== undefined) return lotePorFila[index];
    if (loteGeneral !== 'auto') return loteGeneral;
    if (!row.lote) return '';
    const matches=lotes.filter(lote=>normalizar(lote.nombre)===normalizar(row.lote) && lote.estado==='ACTIVO');
    return matches.length===1 ? String(matches[0].id) : undefined;
  }

  function resolverGrupoLote(nombre: string, loteId: string) {
    const valorBuscado = normalizar(nombre);
    const filasActualizadas: Record<number, string> = { ...lotePorFila };
    listos.forEach((row, index) => {
      if (normalizar(row.lote) === valorBuscado) filasActualizadas[index] = loteId;
    });
    setLotePorFila(filasActualizadas);
  }

  function problemas(row: (typeof listos)[number], index: number) {
    const result: string[] = [];
    for (const [field,column] of Object.entries(mapping)) if(edits[index]?.[field]===undefined && column && prepared?.cellIssues[index]?.[column]) result.push(prepared.cellIssues[index][column]);
    if (!hasAnimalIdentity(row)) result.push('Falta nombre provisorio o caravana: completá al menos uno');
    if (!['BOVINO', 'PORCINO', 'EQUINO', 'OVINO', 'CAPRINO', 'AVIAR'].includes(enumValor(row.especie, ESPECIE_ALIASES))) result.push('Especie inválida');
    if (!['MACHO', 'HEMBRA'].includes(enumValor(row.sexo, SEXO_ALIASES))) result.push('Sexo inválido');
    const categorias = ['VACA','VAQUILLONA','TERNERA','TORO','NOVILLO','TERNERO','CERDA','VERRACO','LECHON','YEGUA','POTRANCA','PADRILLO','POTRO','OVEJA','BORREGA','CARNERO','CORDERO','CABRA','CABRIO','CABRITO','GALLINA','GALLO','POLLO','POLLA'];
    if (!categorias.includes(enumValor(row.categoria,{}))) result.push('Categoría inválida');
    if (row.fechaNacimiento) { try { importDate(row.fechaNacimiento); } catch { result.push('Fecha inválida'); } }
    const key = row.caravana.trim().toLocaleLowerCase();
    if (key && caravanasExistentes.has(key)) result.push('Caravana ya registrada');
    if (key && (repetidasEnArchivo.get(key) ?? 0) > 1) result.push('Caravana repetida en la planilla');
    if (row.peso && (!Number.isFinite(Number(row.peso.replace(',', '.'))) || Number(row.peso.replace(',', '.')) < 0)) result.push('Peso inválido');
    const loteId = loteElegido(row,index);
    if(row.lote && loteId===undefined) result.push('Lote sin resolver: elegí uno existente o dejalo sin asignar explícitamente');
    if(loteId && enumValor(row.especie,ESPECIE_ALIASES)!=='BOVINO') result.push('Solo los bovinos pueden asignarse a estos lotes ganaderos');
    if (loteId && !lotes.some((lote) => String(lote.id) === loteId && lote.estado === 'ACTIVO')) result.push('Lote no disponible');
    return result;
  }

  async function confirmar(retryOriginal=false) {
    if(inFlight.current)return;
    let request=retryOriginal?lastRequest.current:null;
    if(!request) {
      const possible=filasIncluidas.some(({row})=>!row.caravana && row.nombre && (animales.some(animal=>normalizar(animal.nombre??'')===normalizar(row.nombre)) || filasIncluidas.filter(item=>normalizar(item.row.nombre)===normalizar(row.nombre)).length>1));
      if(possible&&!confirmedMatches){toast.error('Revisá y confirmá las coincidencias de nombre.');return;}
      if(!mappingReviewed || new Set(Object.values(mapping).filter(Boolean)).size!==Object.values(mapping).filter(Boolean).length){toast.error('Revisá las columnas antes de confirmar.');return;}
      if(!filasIncluidas.length||filasIncluidas.some(({row,index})=>problemas(row,index).length)){toast.error('Corregí o excluí las filas pendientes.');return;}
      const payload:CreateAnimalDto[]=filasIncluidas.map(({row,index})=>({
        nombre:row.nombre||undefined,caravana:row.caravana||undefined,
        especie:enumValor(row.especie,ESPECIE_ALIASES) as CreateAnimalDto['especie'],
        sexo:enumValor(row.sexo,SEXO_ALIASES) as CreateAnimalDto['sexo'],
        categoria:enumValor(row.categoria,{}) as CreateAnimalDto['categoria'],
        peso:row.peso?Number(row.peso):undefined,
        fechaNacimiento:row.fechaNacimiento?new Date(importDate(row.fechaNacimiento)).toISOString():undefined,
        observaciones:row.observaciones||undefined,loteGanaderoId:Number(loteElegido(row,index))||undefined,
      }));
      inFlight.current=true;setGuardando(true);
      try {attempt.current=await importAttempt(attempt.current,{animales:payload,confirmarCoincidencias:confirmedMatches});}
      catch {inFlight.current=false;setGuardando(false);toast.error('No se pudo preparar la confirmación.');return;}
      request={payload,key:attempt.current.key,confirmed:confirmedMatches,source:importSource(prepared,excluidas)};lastRequest.current=request;
    }
    inFlight.current=true;setGuardando(true);
    try {
      if(!retryOriginal)await ensureImportQuota('animales',request.payload.map(row=>({...row})));
      await onCheckpoint?.(snapshot({uncertain:true}));
      const result=await ganadoApi.importar(request.payload,{idempotencyKey:request.key,confirmarCoincidencias:request.confirmed,origenImportacion:request.source});
      setResultado(result.importados);setUncertain(false);
      await onCheckpoint?.(snapshot({resultado:result.importados,uncertain:false})).catch(()=>undefined);
      onComplete?.(result.importados);
      await queryClient.invalidateQueries({queryKey:['ganado']});await queryClient.invalidateQueries({queryKey:['ganado-lotes']});
      toast.success('Animales importados.');
    }catch(cause){
      if(isRevertedImportError(cause)){if(lastRequest.current)forgetImportAttempt(lastRequest.current.key);attempt.current=null;lastRequest.current=null;setMappingReviewed(false);}
      const status=(cause as {response?:{status?:number}})?.response?.status;
      setUncertain(!status||status>=500);await onCheckpoint?.(snapshot({uncertain:!status||status>=500,lastError:cause instanceof Error?cause.message:'Revisá la confirmación anterior.'})).catch(()=>undefined);
      toast.error((cause as {response?:{data?:{message?:string}}})?.response?.data?.message??'No se confirmó la respuesta. Usá Reintentar confirmación original.');
    }finally{setGuardando(false);inFlight.current=false;}
  }

  function resetFile() {
    setRows([]); setHeaders([]); setMapping({}); setPrepared(null); setMappingReviewed(false);setEdits({});
    setLoteGeneral('auto'); setLotePorFila({}); setExcluidas({}); setResultado(null); setAmbiguous([]);
    attempt.current=null;lastRequest.current=null;setUncertain(false);setConfirmedMatches(false);
  }
  function useSheet(sheet: PreparedSheet, format: NumberFormat) {
    const suggestions=suggestColumns(sheet.columns,CAMPOS);
    setPrepared(sheet);setRows(sheet.rows);setHeaders(sheet.headers);setNumberFormat(format);
    setMapping(suggestions.mapping);setAmbiguous(suggestions.ambiguous);setMappingReviewed(false);
  }

  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Importar animales">
    <section className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <header className="flex items-start justify-between border-b border-slate-200 p-5 dark:border-slate-700">
        <div><h2 className="text-xl font-bold text-slate-900 dark:text-white">Importar animales</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Subí una planilla: vamos a completar automáticamente los datos y podés ajustar las columnas.</p></div>
        <button disabled={guardando} onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={18} /></button>
      </header>
      <div className="overflow-y-auto p-5">
        <ImportDraftSave disabled={guardando} snapshot={snapshot} save={onSaveDraft}/>
        {resultado===null&&<ImportQuotaPreview mode="animales" rows={filasIncluidas.map(({row})=>({...row}))}/>}
        <fieldset disabled={guardando||uncertain}>
        {initialSheet?<p className="mb-3 text-sm text-slate-700 dark:text-slate-300">Hoja del centro de importación: {initialSheet.origen?.archivo} · {initialSheet.origen?.hoja}. Revisá las columnas antes de confirmar.</p>:<WorkbookImportInput fields={CAMPOS} disabled={guardando || resultado !== null} onReset={resetFile} onPrepared={useSheet} />}
        {ambiguous.length>0 && <p className="my-3 text-sm text-amber-800 dark:text-amber-200">Confirmá qué significan estas columnas: {ambiguous.map(id=>CAMPOS.find(field=>field.id===id)?.label).join(', ')}. No se asignaron automáticamente.</p>}
        {resultado !== null ? <div className="my-8 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center dark:border-emerald-800 dark:bg-emerald-950/40"><div className="text-3xl font-bold text-emerald-800 dark:text-emerald-200">{resultado}</div><h3 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">Animales importados</h3><p className="mt-1 text-sm text-slate-700 dark:text-slate-300">La importación se guardó correctamente en esta organización.</p></div> : headers.length > 0 && <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CAMPOS.map((field) => <label key={field.id} className="text-sm font-medium text-slate-700 dark:text-slate-200">{field.label}
              <select disabled={guardando} value={mapping[field.id] ?? ''} onChange={(event) => { setMappingReviewed(false);setConfirmedMatches(false);setEdits({}); if(field.id==='lote')setLotePorFila({}); setMapping((current) => ({ ...current, [field.id]: event.target.value || undefined })); }} className="input mt-1 w-full">
                <option value="">No importar</option>{headers.map((header) => <option key={header} value={header}>{header}</option>)}
              </select>
            </label>)}
          </div>
          <label className="my-3 flex gap-2 text-sm text-slate-800 dark:text-slate-100"><input disabled={guardando} type="checkbox" checked={mappingReviewed} onChange={event=>setMappingReviewed(event.target.checked)}/>Revisé las correspondencias. Las columnas marcadas “No importar” quedarán fuera.</label>
          {new Set(Object.values(mapping).filter(Boolean)).size !== Object.values(mapping).filter(Boolean).length && <p role="alert" className="text-red-700 dark:text-red-300">Una columna está asignada a más de un campo. Revisá las correspondencias.</p>}
          <div className="mt-5 max-w-sm"><label className="text-sm font-semibold text-slate-800 dark:text-slate-100">Asignar un lote a toda la importación (opcional)
            <select disabled={guardando} value={loteGeneral} onChange={(event) => {setLoteGeneral(event.target.value);setLotePorFila({});}} className="input mt-1 w-full"><option value="auto">Usar coincidencias por nombre</option><option value="">Dejar todos sin lote</option>{lotes.filter((lote) => lote.estado === 'ACTIVO').map((lote) => <option key={lote.id} value={lote.id}>{lote.nombre}</option>)}</select>
          </label><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">También podés elegir un lote distinto en cada fila.</p></div>
          <ImportRelationManager kind="LOTE_GANADERO" names={gruposDeLote} options={lotes.filter(lote=>lote.estado==='ACTIVO')} owner={owner} disabled={guardando||resultado!==null} valueFor={name=>{const index=listos.findIndex(row=>normalizar(row.lote)===normalizar(name));return index>=0?loteElegido(listos[index],index):undefined;}} onAssign={resolverGrupoLote} onCreated={async(record,name)=>{await queryClient.invalidateQueries({queryKey:['ganado-lotes']});if(name)resolverGrupoLote(name,String(record.id));}}/>
          <p className="my-3 text-sm">Cada fila necesita nombre o caravana, al menos uno. Si todavía no tiene caravana, usá un nombre provisorio. Las caravanas repetidas no se permiten.</p>
          <label className="my-3 flex gap-2 text-sm"><input disabled={guardando} type="checkbox" checked={confirmedMatches} onChange={event=>setConfirmedMatches(event.target.checked)}/>Si hay animales sin caravana con nombres provisorios repetidos, revisé que son animales distintos. No se sobrescribirá ninguno.</label>
          {filasIncluidas.filter(({row})=>!row.caravana && row.nombre && animales.some(animal=>normalizar(animal.nombre??'')===normalizar(row.nombre))).map(({row,index})=><p key={index} className="text-sm text-amber-800 dark:text-amber-200">Posible coincidencia: {row.nombre}. Revisá la caravana en Ganadería antes de confirmar.</p>)}
          <p className="mt-3 rounded-lg bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950/40 dark:text-sky-100">El servidor vuelve a verificar permisos, límites y caravanas antes de guardar. La operación se confirma completa o no se guarda.</p>
        </>}
        {prepared && <ImportRowEditor compact quotaMode="animales" quotaRows={listos.map(row=>({...row}))} rows={listos} fields={CAMPOS.filter(field=>field.id!=='lote').map(field=>({id:field.id,label:field.label,optional:['nombre','caravana','peso','fechaNacimiento','observaciones'].includes(field.id)}))} sourceRows={prepared.sourceRows} excluded={excluidas} edits={edits} disabled={guardando||resultado!==null} completed={resultado!==null} downloadDisabled={guardando}
          onEdits={value=>{setEdits(value);setConfirmedMatches(false);}} onExcluded={setExcluidas} issue={(row,index)=>problemas(row as (typeof listos)[number],index).join('; ')}
          extra={index=><select disabled={guardando||resultado!==null} className="input min-w-32" aria-label={'Lote fila '+prepared.sourceRows[index]} value={loteElegido(listos[index],index)??"pending"} onChange={event=>setLotePorFila(current=>({...current,[index]:event.target.value}))}><option value="pending" disabled>Relación pendiente</option><option value="">Sin lote</option>{lotes.filter(lote=>lote.estado==='ACTIVO').map(lote=><option key={lote.id} value={lote.id}>{lote.nombre}</option>)}</select>}
          exportExtras={index=>({lote:lotes.find(lote=>String(lote.id)===loteElegido(listos[index],index))?.nombre??(loteElegido(listos[index],index)===''?'':listos[index].lote)})}/>}
        </fieldset>
        {uncertain&&<p role="alert" className="my-3 text-amber-800 dark:text-amber-200">La respuesta quedó sin confirmar. Las ediciones están pausadas para reintentar exactamente la misma solicitud. <button disabled={guardando} type="button" className="font-semibold underline" onClick={()=>void confirmar(true)}>Reintentar confirmación original</button></p>}
      </div>
      <footer className="flex justify-end gap-2 border-t border-slate-200 p-4 dark:border-slate-700"><button disabled={guardando} onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">{resultado !== null ? 'Listo' : 'Cerrar'}</button>{resultado === null && rows.length > 0 && <button disabled={uncertain || !mappingReviewed || new Set(Object.values(mapping).filter(Boolean)).size !== Object.values(mapping).filter(Boolean).length || guardando || !filasIncluidas.length || filasIncluidas.some(({ row, index }) => problemas(row, index).length > 0)} onClick={() => void confirmar()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{guardando ? 'Importando…' : `Importar ${filasIncluidas.length} animales`}</button>}</footer>
    </section>
  </div>;
}
