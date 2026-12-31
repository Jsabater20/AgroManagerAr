import { lazy, Suspense, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import DomainImportModal from './DomainImportModal';
import { loadWorkspaceImportContext } from '../../api/import-workspace.api';
import type { WorkspaceImportMode } from '../../lib/importWorkspace';
import type { PreparedSheet, NumberFormat } from '../../lib/flexibleImport';
import { getErrorMessage } from '../../lib/errorMessage';
import { useAuthStore } from '../../store/auth.store';
import ImportPreparationPanel from './ImportPreparationPanel';
import ImportCatalogPreparation from './ImportCatalogPreparation';
import { assignImportRelation, reviewImportRelations, matchingProviders, manualImportSheet } from '../../lib/importRelationReview';
import type { ImportProvider } from '../../lib/importRelationReview';
import { importDependencies } from '../../lib/importDependencies';
import { draftValue } from '../../lib/importDraft';
import type { ImportDraftProps } from '../../lib/importDraft';
import ImportDraftSave from './ImportDraftSave';
import { choiceLabel } from '../../lib/domainImport';

const GanadoImportModal = lazy(() => import('../../pages/ganado/GanadoImportModal'));
const MaquinariasImportModal = lazy(() => import('../../pages/maquinarias/MaquinariasImportModal'));

export default function ImportWorkspaceReview({ id, mode, sheet, format, owner, onClose, onComplete, providers=[],draft,onCheckpoint,onSaveDraft }: {
  id: string; mode: WorkspaceImportMode; sheet: PreparedSheet; format: NumberFormat; owner: boolean; onClose: () => void; onComplete: (count: number) => void; providers?:ImportProvider[];
} & ImportDraftProps) {
  const { orgId } = useParams();
  const userId = useAuthStore(state => state.usuario?.id);
  const pro = useAuthStore(state => state.isPro());
  const client = useQueryClient();
  const [target, setTarget] = useState<string>(draftValue(draft,'targetId','')?.toString()??'');
  const [preparing, setPreparing] = useState(!draft?.uncertain);
  const [resolvedSheet, setResolvedSheet] = useState<PreparedSheet>(draftValue(draft,'sheet',()=>draftValue(draft,'prepared',sheet)));
  const [parentMode,setParentMode]=useState<WorkspaceImportMode|null>(null);
  const context = useQuery({ queryKey: ['import-workspace-context', userId, orgId, id, mode, pro], queryFn: () => loadWorkspaceImportContext(mode, owner, Number(orgId), pro), retry: false });
  function complete(count: number) {
    onComplete(count);
    void client.invalidateQueries({ queryKey: ['importaciones-historial'] });
    void client.invalidateQueries({ queryKey: ['import-workspace-context'] });
  }
  const historical = mode === 'mantenimientos' || mode === 'gastos-maquinaria';
  const relationIssues = mode === 'animales' || mode === 'maquinarias' ? [] : reviewImportRelations(mode, resolvedSheet, format, context.data?.context ?? {});
  if (preparing || context.isPending || context.isError || (historical && !target)) return <div role="dialog" aria-modal="true" aria-label="Preparar revisión de importación" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
    <section className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-slate-300 bg-white p-5 text-slate-900 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
      <h2 className="text-lg font-bold">Preparar la revisión</h2>
      <ImportDraftSave disabled={context.isFetching} snapshot={()=>({...draft,sheet:resolvedSheet,prepared:resolvedSheet,format,numberFormat:format,targetId:target?Number(target):undefined})} save={onSaveDraft}/>
      <p className="text-sm">Continuá para revisar los datos. Te vamos a pedir ayuda solo con los que falten o no tengan una coincidencia clara.</p>
      <details className="rounded-xl border border-slate-300 p-3 dark:border-slate-600"><summary className="cursor-pointer text-sm font-semibold">Preparar registros relacionados (opcional)</summary><div className="mt-3 space-y-3">
      {owner&&<ImportPreparationPanel/>}
      {owner&&(mode==='siembras'||mode==='siembras-historicas')&&<ImportCatalogPreparation onCreated={()=>context.refetch()}/>}
      {owner&&(importDependencies[mode]??[]).map(parent=><button key={parent} type="button" onClick={()=>setParentMode(parent)} className="mr-2 rounded-lg border px-3 py-2 text-sm">Preparar un destino de {parent}</button>)}
      {relationIssues.map(issue=>matchingProviders(issue.field,issue.value,providers).map(provider=><p key={issue.id+provider.sourceId} className="rounded-lg border border-sky-400 p-2 text-sm">{issue.label} «{issue.value}» aparece en {provider.title}. {provider.confirmed?'Esa hoja tiene una carga confirmada: actualizá y elegí su registro real.':'Primero confirmá ese destino desde su hoja. No se creará otro por este nombre.'}</p>))}
      {relationIssues.map(issue=><div key={issue.id} className="rounded-xl border border-amber-400 p-3 text-sm"><p><strong>{issue.label}: {issue.value}</strong> · {issue.rows.length} filas · {issue.ambiguous?'varias coincidencias':'sin coincidencia única'}</p><label>Elegir destino existente<select className="input mt-2 w-full" value="" onChange={event=>{if(event.target.value)setResolvedSheet(current=>assignImportRelation(current,issue.column,issue.rows,event.target.value));}}><option value="">Resolver este grupo</option>{issue.options.map(option=><option key={option.id} value={choiceLabel(option)}>{choiceLabel(option)}</option>)}</select></label><p>Si el destino está en otra planilla, importá primero esa hoja y volvé a actualizar los destinos. Las filas sin resolver seguirán pendientes en la revisión.</p></div>)}
      {!owner&&<p className="text-sm">Si falta un campo o lote, pedile al owner que lo prepare. No se guardará esta hoja hasta que confirmes la revisión.</p>}
      {context.data?.context?.choices&&<ul className="list-inside list-disc text-sm">{Object.entries(context.data.context.choices).map(([name,options])=><li key={name}>{name}: {options.length} destinos disponibles{options.length?'':'. Prepará primero los registros relacionados.'}</li>)}</ul>}
      <button type="button" disabled={context.isFetching} onClick={()=>void context.refetch()} className="rounded-lg border px-3 py-2">Actualizar destinos después de prepararlos</button>
      </div></details>
      {context.isPending && <p role="status">Verificando tus accesos y los registros de destino…</p>}
      {context.isError && <><p role="alert">{getErrorMessage(context.error, 'No pudimos cargar los destinos. Revisá tus accesos o pedile ayuda al owner. No se importó ningún registro.')}</p><button type="button" onClick={() => void context.refetch()} className="rounded-lg border px-3 py-2">Reintentar</button></>}
      {historical && context.data && <label className="block">¿A qué maquinaria pertenece toda esta hoja?<select className="input mt-2 w-full" value={target} onChange={event => setTarget(event.target.value)}><option value="">Elegir maquinaria</option>{context.data.maquinarias?.map(item => <option key={item.id} value={item.id}>{item.nombre} · #{item.id}</option>)}</select><span className="mt-2 block text-sm">Si hay varios equipos en la misma hoja, separalos antes de importar. No se asignarán por suposición.</span></label>}
      <button type="button" onClick={onClose} className="rounded-lg border px-4 py-2">Volver a mis archivos</button>
      {context.isSuccess&&<button type="button" disabled={context.isFetching||(historical&&!target)} onClick={()=>setPreparing(false)} className="ml-2 rounded-lg bg-emerald-800 px-4 py-2 text-white disabled:opacity-50">Continuar con columnas y relaciones</button>}
      {parentMode&&<ImportWorkspaceReview key={parentMode} id={id+'-preparar-'+parentMode} mode={parentMode} sheet={manualImportSheet(parentMode)} format="decimal-dot" owner={owner} onClose={()=>setParentMode(null)} onComplete={()=>{void context.refetch();}}/>}
    </section>
  </div>;
  const common = { initialSheet: resolvedSheet, initialFormat: format, onClose, onComplete: complete,draft,onCheckpoint,onSaveDraft };
  return <Suspense fallback={<p role="status">Abriendo revisión…</p>}>
    {mode === 'animales' ? <GanadoImportModal {...common} animales={context.data.animales ?? []} lotes={context.data.lotes ?? []} /> : mode === 'maquinarias' ? <MaquinariasImportModal {...common} existing={context.data.maquinarias ?? []} /> : <DomainImportModal {...common} mode={mode} context={context.data.context} targetId={historical ? Number(target) : undefined} />}
  </Suspense>;
}
