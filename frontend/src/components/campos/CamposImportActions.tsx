import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { camposApi } from '../../api/campos.api';
import { useAuthStore } from '../../store/auth.store';
import { choiceLabel } from '../../lib/domainImport';
import DomainImportModal from '../ui/DomainImportModal';

export default function CamposImportActions({campo}:{campo?:{id:number;nombre:string}}){
  const {orgId}=useParams();
  const user=useAuthStore(state=>state.usuario);
  const owner=user?.organizaciones?.some(item=>item.id===Number(orgId)&&item.propietarioId===user.id)??false;
  const [mode,setMode]=useState<'campos'|'lotes'|null>(null);
  const fields=useQuery({queryKey:['campos',orgId],queryFn:()=>camposApi.getAll(),enabled:owner&&Boolean(mode)&&!campo,retry:false});
  if(!owner)return null;
  const choices=campo?[campo]:fields.data??[];
  const ready=Boolean(campo)||fields.isSuccess;
  const button='min-h-11 rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-500 dark:text-emerald-100 dark:hover:bg-emerald-900';
  return <aside className="my-4 space-y-3 rounded-xl border border-emerald-400 bg-emerald-50 p-4 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100">
    <p className="font-semibold">{campo?'¿Tenés los lotes de este campo en una planilla?':'¿Ya tenés campos o lotes en una planilla?'}</p>
    <p className="text-sm">Subí tu Excel o CSV, revisá las columnas y confirmá la carga. {campo?'Si no hay una columna de campo, se preselecciona '+campo.nombre+'.':'Si tenés ambos, importá primero los campos y después sus lotes.'} No se crean registros sin tu confirmación.</p>
    <div className="flex flex-wrap gap-2">{!campo&&<button type="button" className={button} onClick={()=>setMode('campos')}>Importar campos</button>}<button type="button" className={button} onClick={()=>setMode('lotes')}>{campo?'Importar lotes de este campo':'Importar lotes'}</button></div>
    {mode&&!ready&&<div role="dialog" aria-modal="true" aria-label="Preparar importación de campos y lotes" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"><section className="rounded-xl border border-slate-300 bg-white p-5 text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">{fields.isError?<><p role="alert">No pudimos consultar tus campos. No se importó nada.</p><button type="button" className={button} onClick={()=>void fields.refetch()}>Reintentar</button></>:<p role="status">Consultando los campos existentes…</p>}<button type="button" className="ml-3 min-h-11 underline" onClick={()=>setMode(null)}>Cerrar</button></section></div>}
    {mode&&ready&&<DomainImportModal mode={mode} context={mode==='campos'?{existingNames:choices.map(item=>item.nombre)}:{choices:{campo:choices}}} defaultValues={campo&&mode==='lotes'?{campo:choiceLabel(campo)}:undefined} onClose={()=>setMode(null)}/>}
  </aside>;
}
