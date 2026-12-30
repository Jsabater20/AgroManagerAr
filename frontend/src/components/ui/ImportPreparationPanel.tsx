import { useImportRelations } from '../../hooks/useImportRelations';
import ImportRelationManager from './ImportRelationManager';

export default function ImportPreparationPanel() {
  const {owner,fields}=useImportRelations();
  if(!owner)return null;
  return <details className="rounded-xl border border-slate-300 bg-white p-4 text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
    <summary className="cursor-pointer font-semibold">Preparar un campo o lote que todavía no existe</summary>
    <p className="mt-2 text-sm">Antes de importar datos relacionados, podés crear cada destino con sus datos obligatorios y confirmación explícita. No se inventan superficies.</p>
    <ImportRelationManager kind="CAMPO" names={[]} options={fields.data??[]} owner={owner} disabled={fields.isPending} valueFor={()=>undefined} onAssign={()=>undefined} onCreated={async()=>{await fields.refetch();}}/>
    <ImportRelationManager kind="LOTE" names={[]} options={[]} parentCampos={fields.data??[]} owner={owner} disabled={fields.isPending} valueFor={()=>undefined} onAssign={()=>undefined} onCreated={async()=>{await fields.refetch();}}/>
  </details>;
}
