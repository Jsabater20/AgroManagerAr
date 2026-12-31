import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { dailyActions } from '../../config/dailyActions';
import { organizacionesApi } from '../../api/organizaciones.api';

export default function DailyActions({orgId,owner}:{orgId:number;owner:boolean}){
  const member=useQuery({queryKey:['miembro-actual',orgId],queryFn:()=>organizacionesApi.obtenerMiembroActual(orgId),enabled:orgId>0&&!owner,retry:false});
  if(!Number.isSafeInteger(orgId)||orgId<=0)return null;
  const actions=dailyActions(orgId,owner,(member.data?.modulos??[]).filter(item=>item.activo).map(item=>item.moduloNombre));
  return <details className="mb-5 rounded-xl border border-slate-300 bg-white p-3 text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
    <summary className="cursor-pointer py-1 font-semibold">Registrar información o importar planillas</summary>
    <p className="my-3 text-sm text-slate-600 dark:text-slate-300">Para un registro, abrí su sección y elegí el botón de carga. Si ya tenés muchos datos, importá tu Excel o CSV y revisalos antes de confirmar. Estos accesos no guardan nada por sí solos.</p>
    {!owner&&member.isPending?<p role="status">Verificando tus accesos…</p>:!owner&&member.isError?<p role="alert">No pudimos verificar tus permisos. Reintentá desde el menú.</p>:<nav aria-label="Carga de información" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {actions.map(item=><Link key={item.to} to={item.to} className="rounded-lg border border-slate-300 p-3 hover:border-emerald-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:border-slate-600"><span className="block text-sm font-semibold">{item.label}</span><span className="mt-1 block text-xs text-slate-600 dark:text-slate-300">{item.description}</span></Link>)}
      <Link to={`/org/${orgId}/importaciones`} className="rounded-lg border border-emerald-600 bg-emerald-50 p-3 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100"><span className="block text-sm font-bold">Importar mis planillas</span><span className="mt-1 block text-xs">Varios registros, con vista previa y confirmación.</span></Link>
    </nav>}
  </details>;
}
