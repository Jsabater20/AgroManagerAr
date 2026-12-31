import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { importHistoryApi } from '../../api/import-history.api';
import type { ImportReverseReview, ReverseImportRequest } from '../../api/import-history.api';
import { forgetImportAttempt } from '../../lib/importAttempt';
import { getErrorMessage } from '../../lib/errorMessage';
import { useAuthStore } from '../../store/auth.store';

const filters:Record<string,string>={BIENVENIDA_CAMPO:'Configuración inicial de campo',LLUVIAS:'Lluvias medidas',TRABAJOS:'Trabajos del equipo',COSTOS_ESTIMADOS:'Costos estimados',COSTOS_REALES:'Costos reales',LOTES_GANADEROS:'Lotes ganaderos',PESAJES:'Pesajes históricos',PRENECES:'Preñeces',CONTROLES_GANADEROS:'Controles históricos',CAMPOS:'Campos',LOTES:'Lotes agrícolas',CAMPANIAS:'Campañas',SIEMBRAS_HISTORICAS:'Siembras históricas',ANIMALES:'Animales',MAQUINARIAS:'Maquinarias',INSUMOS:'Insumos',FINANZAS:'Ingresos y gastos',ORDENES:'Ordeñes',GALPONES:'Galpones',REGISTROS_AVICOLAS:'Producción avícola',SIEMBRAS:'Siembras',COSECHAS:'Cosechas agrícolas',APLICACIONES:'Aplicaciones',CULTIVOS_FRUTI:'Cultivos frutihortícolas',COSECHAS_FRUTI:'Cosechas frutihortícolas',CUADROS_YERBA:'Cuadros de yerba',COSECHAS_YERBA:'Cosechas de yerba',TAREAS:'Tareas',MANTENIMIENTOS:'Mantenimientos',GASTOS_MAQUINARIA:'Gastos de maquinaria',RELACION_CAMPO:'Preparación de campo',RELACION_LOTE:'Preparación de lote',RELACION_LOTE_GANADERO:'Preparación de lote ganadero'};
const dateText=(value:string)=>new Date(value).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'});

export default function ImportHistoryPanel(){
  const {orgId}=useParams();
  const userId=useAuthStore(state=>state.usuario?.id);
  const client=useQueryClient();
  const [page,setPage]=useState(1);
  const [filter,setFilter]=useState('');
  const [selected,setSelected]=useState('');
  const [recordPage,setRecordPage]=useState(0);
  const [review,setReview]=useState<ImportReverseReview|null>(null);
  const [reason,setReason]=useState('');
  const [accepted,setAccepted]=useState(false);
  const [busy,setBusy]=useState(false);
  const [uncertain,setUncertain]=useState(false);
  const [error,setError]=useState('');
  const [success,setSuccess]=useState('');
  const inFlight=useRef(false);
  const lastRequest=useRef<{id:string;body:ReverseImportRequest}|null>(null);
  const history=useQuery({queryKey:['importaciones-historial',Number(orgId),userId,page,filter],queryFn:()=>importHistoryApi.list(page,filter),retry:false});
  const detail=useQuery({queryKey:['importacion-detalle',Number(orgId),userId,selected],queryFn:()=>importHistoryApi.detail(selected),enabled:!!selected,retry:false});
  const locked=busy||uncertain;
  function select(id:string){if(locked)return;setSelected(id);setRecordPage(0);setReview(null);setReason('');setAccepted(false);setError('');setSuccess('');lastRequest.current=null;}
  async function preview(){
    if(inFlight.current||!selected)return;
    inFlight.current=true;setBusy(true);setError('');setAccepted(false);
    try{setReview(await importHistoryApi.review(selected));}catch(cause){setError(getErrorMessage(cause,'No se pudo verificar si es seguro revertir.'));}
    finally{inFlight.current=false;setBusy(false);}
  }
  async function reverse(){
    if(inFlight.current)return;
    let request=uncertain?lastRequest.current:null;
    if(!request){if(!selected||!review?.permitido||!review.token||!accepted||reason.trim().length<5)return;request={id:selected,body:{confirmarId:selected,token:review.token,motivo:reason.trim()}};lastRequest.current=request;}
    inFlight.current=true;setBusy(true);setError('');
    try{
      const result=await importHistoryApi.reverse(request.id,request.body);
      forgetImportAttempt(result.confirmacion);
      setUncertain(false);setReview(null);setAccepted(false);setSuccess('Reversión completada: '+result.eliminados+' registros eliminados. El historial y el motivo se conservan.');
      await client.invalidateQueries();
    }catch(cause){const status=(cause as {response?:{status?:number}})?.response?.status;setUncertain(!status||status>=500);if(status&&status<500){setReview(null);setAccepted(false);}setError(getErrorMessage(cause,'No se confirmó la respuesta. Reintentá la misma reversión.'));}
    finally{inFlight.current=false;setBusy(false);}
  }
  return <section className="space-y-4 rounded-2xl border border-slate-300 bg-white p-5 text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
    <header><h2 className="text-xl font-bold">Historial de importaciones</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Cargas confirmadas de este establecimiento. El owner ve las del equipo; cada miembro ve las propias en sus módulos habilitados. Los intentos que no llegaron a guardarse no aparecen.</p></header>
    <label className="block text-sm">Filtrar sección<select disabled={locked} className="input mt-1 w-full" value={filter} onChange={event=>{select('');setFilter(event.target.value);setPage(1);}}><option value="">Todas las secciones</option>{Object.entries(filters).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    {history.isPending&&<p role="status">Cargando historial…</p>}
    {history.isError&&<p role="alert" className="text-red-700 dark:text-red-300">No se pudo cargar el historial. <button type="button" className="underline" onClick={()=>void history.refetch()}>Reintentar</button></p>}
    {history.data&&<><p className="text-sm">{history.data.total} cargas confirmadas. Las antiguas pueden no incluir archivo de origen ni reversión automática.</p><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Fecha','Sección y origen','Realizada por','Registros','Estado','Detalle'].map(title=><th key={title} className="p-2">{title}</th>)}</tr></thead><tbody>{history.data.items.map(item=><tr key={item.id} className="border-t border-slate-200 dark:border-slate-700"><td className="p-2">{dateText(item.createdAt)}</td><td className="p-2"><strong>{item.seccion}</strong><span className="mt-1 block text-xs text-slate-600 dark:text-slate-300">{item.origen?.archivo??'Archivo no registrado'}{item.origen?.hoja?' · '+item.origen.hoja:''}</span></td><td className="p-2">{item.usuario?.nombre??'Usuario'}</td><td className="p-2">{item.cantidad??'—'}</td><td className="p-2"><span className={item.revertidaAt?'rounded bg-amber-100 px-2 py-1 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200':'rounded bg-emerald-100 px-2 py-1 text-xs text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'}>{item.revertidaAt?'Revertida':'Confirmada'}</span></td><td className="p-2"><button type="button" disabled={locked} onClick={()=>select(item.id)} className="font-semibold text-sky-800 underline dark:text-sky-300">Ver detalle</button></td></tr>)}</tbody></table></div>{!history.data.items.length&&<p className="rounded-lg border border-dashed border-slate-300 p-4 dark:border-slate-600">Todavía no hay cargas confirmadas para este filtro.</p>}<div className="flex flex-wrap items-center gap-3 text-sm"><button disabled={locked||page<=1} type="button" className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={()=>{select('');setPage(value=>value-1);}}>Anterior</button><span>Página {page} de {Math.max(1,history.data.pages)}</span><button disabled={locked||page>=history.data.pages} type="button" className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={()=>{select('');setPage(value=>value+1);}}>Siguiente</button></div></>}
    {selected&&<div className="space-y-3 rounded-xl border border-sky-300 bg-sky-50 p-4 text-sky-950 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-100">
      <h3 className="font-bold">Detalle de la carga</h3>
      {detail.isPending&&<p>Cargando detalle…</p>}{detail.isError&&<p role="alert">No se pudo cargar el detalle. <button className="underline" type="button" onClick={()=>void detail.refetch()}>Reintentar</button></p>}
      {detail.data&&<><p className="text-sm">{detail.data.seccion} · {dateText(detail.data.createdAt)} · {detail.data.cantidad??'—'} registros.</p><p className="break-all text-xs">Referencia: {detail.data.id}</p>{detail.data.origen&&<p className="text-sm">Archivo: {detail.data.origen.archivo} · Hoja: {detail.data.origen.hoja} · Leídas: {detail.data.origen.filasLeidas} · Excluidas: {detail.data.origen.filasExcluidas}</p>}
        {!!detail.data.registros.length&&<><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr><th className="p-2">Tipo</th><th className="p-2">ID</th><th className="p-2">Nombre / identificación</th></tr></thead><tbody>{detail.data.registros.slice(recordPage*25,(recordPage+1)*25).map(row=><tr key={row.modelo+row.id} className="border-t border-sky-200 dark:border-sky-800"><td className="p-2">{row.modelo}</td><td className="p-2">{row.id}</td><td className="p-2">{row.nombre}{row.caravana?' · '+row.caravana:''}</td></tr>)}</tbody></table></div><div className="flex gap-3 text-sm"><button disabled={recordPage===0||locked} type="button" onClick={()=>setRecordPage(value=>value-1)}>Registros anteriores</button><button disabled={(recordPage+1)*25>=detail.data.registros.length||locked} type="button" onClick={()=>setRecordPage(value=>value+1)}>Más registros</button></div></>}
        {detail.data.revertidaAt?<p className="text-sm">Revertida el {dateText(detail.data.revertidaAt)} por {detail.data.revertidaPorNombre??'Owner'}. Motivo: {detail.data.motivoReversion}</p>:<><p className="text-sm">{detail.data.aviso}</p>{detail.data.esOwner&&<button disabled={locked} type="button" onClick={()=>void preview()} className="rounded-lg border border-sky-700 px-3 py-2 text-sm font-semibold dark:border-sky-400">1. Revisar si se puede revertir</button>}</>}
      </>}
      {review&&<div className="space-y-3 rounded-xl border border-amber-400 bg-amber-50 p-4 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"><h4 className="font-bold">{review.permitido?'2. Confirmar reversión de '+review.total+' registros':'Reversión bloqueada para proteger tus datos'}</h4>{review.motivos.map((reasonText,index)=><p key={index} className="text-sm">{reasonText}</p>)}{review.permitido&&<><p className="text-sm">Se eliminarán únicamente los registros creados por esta carga. No se restaurarán datos anteriores ni se borrarán registros vinculados. Esta acción no se puede deshacer desde el historial.</p><fieldset disabled={locked} className="space-y-3"><label className="block text-sm">Motivo obligatorio<textarea minLength={5} maxLength={500} className="input mt-1 w-full" value={reason} onChange={event=>setReason(event.target.value)} placeholder="Por ejemplo: cargué la planilla equivocada"/></label><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={accepted} onChange={event=>setAccepted(event.target.checked)}/>Revisé el detalle y autorizo eliminar los {review.total} registros de esta carga.</label></fieldset><button disabled={busy||uncertain||!accepted||reason.trim().length<5} type="button" onClick={()=>void reverse()} className="rounded-lg bg-red-800 px-4 py-2 font-semibold text-white disabled:opacity-50">Confirmar reversión de {review.total} registros</button></>}</div>}
      {uncertain&&<p role="alert" className="text-sm">La respuesta quedó pendiente. No cambies la operación. <button disabled={busy} type="button" onClick={()=>void reverse()} className="font-semibold underline">Reintentar la misma reversión</button></p>}
      {error&&<p role="alert" className="rounded-lg border border-red-400 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}{success&&<p role="status" className="rounded-lg border border-emerald-400 bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{success}</p>}
    </div>}
  </section>;
}
