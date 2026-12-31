import { lazy, Suspense, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { organizacionesApi } from '../../api/organizaciones.api';
import { loadWorkspaceImportContext } from '../../api/import-workspace.api';
import { importsForSection } from '../../config/imports';
import type { ImportGuide } from '../../config/imports';
import type { WorkspaceImportMode } from '../../lib/importWorkspace';
import { downloadImportTemplate } from '../../lib/importTemplate';
import { getErrorMessage } from '../../lib/errorMessage';

const DomainImportModal=lazy(()=>import('./DomainImportModal'));
const GanadoImportModal=lazy(()=>import('../../pages/ganado/GanadoImportModal'));
const MaquinariasImportModal=lazy(()=>import('../../pages/maquinarias/MaquinariasImportModal'));

function LocalImport({mode,owner,orgId,onClose}:{mode:WorkspaceImportMode;owner:boolean;orgId:number;onClose:()=>void}){
  const pro=useAuthStore(state=>state.isPro());
  const userId=useAuthStore(state=>state.usuario?.id);
  const [target,setTarget]=useState('');
  const context=useQuery({queryKey:['section-import-context',userId,orgId,mode,pro],queryFn:()=>loadWorkspaceImportContext(mode,owner,orgId,pro),retry:false});
  const historical=mode==='mantenimientos'||mode==='gastos-maquinaria';
  const panel='w-full max-w-xl space-y-4 rounded-2xl border border-slate-300 bg-white p-5 text-slate-900 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100';
  if(context.isPending||context.isError||(historical&&!target))return <div role="dialog" aria-modal="true" aria-label="Preparar importación" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"><section className={panel}><h2 className="text-lg font-bold">Importar planilla</h2>{context.isPending?<p role="status">Cargando los registros disponibles…</p>:context.isError?<><p role="alert">{getErrorMessage(context.error,'No pudimos cargar los datos. Reintentá; no se guardó nada.')}</p><button type="button" className="min-h-11 rounded-lg border px-3" onClick={()=>void context.refetch()}>Reintentar</button></>:<label className="block font-semibold">¿De qué maquinaria son estos registros?<select className="input mt-2 w-full" value={target} onChange={event=>setTarget(event.target.value)}><option value="">Elegir maquinaria</option>{context.data.maquinarias?.map(item=><option key={item.id} value={item.id}>{item.nombre}</option>)}</select></label>}<button type="button" className="min-h-11 rounded-lg border px-3" onClick={onClose}>Cerrar</button></section></div>;
  return <Suspense fallback={<p role="status">Abriendo importación…</p>}>{mode==='animales'?<GanadoImportModal onClose={onClose} animales={context.data.animales??[]} lotes={context.data.lotes??[]}/>:mode==='maquinarias'?<MaquinariasImportModal onClose={onClose} existing={context.data.maquinarias??[]}/>:<DomainImportModal mode={mode} context={context.data.context} targetId={historical?Number(target):undefined} onClose={onClose}/>}</Suspense>;
}

export default function SectionImports(){
  const {orgId}=useParams();
  const {pathname}=useLocation();
  const user=useAuthStore(state=>state.usuario);
  const owner=user?.organizaciones?.some(item=>item.id===Number(orgId)&&item.propietarioId===user.id)??false;
  const [open,setOpen]=useState(false);
  const [mode,setMode]=useState<WorkspaceImportMode|null>(null);
  const [error,setError]=useState('');
  const member=useQuery({queryKey:['miembro-actual',Number(orgId)],queryFn:()=>organizacionesApi.obtenerMiembroActual(Number(orgId)),enabled:Number(orgId)>0&&!owner,retry:false});
  const section=pathname.split('/').filter(Boolean)[2];
  const guides=importsForSection(section,owner,(member.data?.modulos??[]).filter(item=>item.activo).map(item=>item.moduloNombre));
  if(!guides.length)return null;
  async function download(guide:ImportGuide,format:'xlsx'|'csv'){
    setError('');try{await downloadImportTemplate(guide,format);}catch{setError('No pudimos descargar la plantilla. Probá otra vez.');}
  }
  const button='min-h-11 rounded-lg border border-slate-400 px-3 py-2 text-sm font-semibold dark:border-slate-500';
  return <><button type="button" onClick={()=>setOpen(true)} className={button+' inline-flex items-center gap-2 bg-white text-emerald-900 dark:bg-slate-900 dark:text-emerald-200'}><FileSpreadsheet size={18} aria-hidden="true"/>Importar Excel o CSV</button>{open&&!mode&&<div role="dialog" aria-modal="true" aria-label="Planillas de esta sección" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"><section className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-slate-300 bg-white p-5 text-slate-900 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"><header className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">¿Qué querés importar?</h2><button type="button" className={button} onClick={()=>setOpen(false)}>Cerrar</button></header><p className="text-sm">Usá tu planilla o descargá un ejemplo. Revisás los datos antes de guardarlos.</p>{guides.map(guide=><article key={guide.id} className="rounded-xl border border-slate-300 p-4 dark:border-slate-600"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">{guide.title}</h3><button type="button" className="min-h-11 rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white" onClick={()=>setMode(guide.id as WorkspaceImportMode)}>Subir planilla de {guide.title.toLocaleLowerCase()}</button></div><details className="mt-3 text-sm"><summary className="cursor-pointer py-1">Descargar plantilla (opcional)</summary><div className="mt-2 flex flex-wrap gap-2"><button type="button" className={button} onClick={()=>void download(guide,'xlsx')}>Excel</button><button type="button" className={button} onClick={()=>void download(guide,'csv')}>CSV</button></div></details></article>)}{error&&<p role="alert">{error}</p>}</section></div>}{open&&mode&&<LocalImport key={mode} mode={mode} owner={owner} orgId={Number(orgId)} onClose={()=>{setMode(null);setOpen(false);}}/>}</>;
}
