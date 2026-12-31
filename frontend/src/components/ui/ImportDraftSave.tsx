import { useState } from 'react';
import type { ImportReviewDraft } from '../../lib/importDraft';
export default function ImportDraftSave({disabled,snapshot,save}:{disabled:boolean;snapshot:()=>ImportReviewDraft;save?:(draft:ImportReviewDraft)=>Promise<void>}) {
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  if(!save)return null;
  return <div className="my-3 text-sm"><button disabled={disabled||busy} type="button" className="rounded-lg border border-sky-600 px-3 py-2 font-semibold text-sky-900 disabled:opacity-50 dark:text-sky-200" onClick={async()=>{setBusy(true);setError('');try{await save(snapshot());}catch{setError('No se pudo guardar el borrador. No cierres: descargá los pendientes o reintentá.');}finally{setBusy(false);}}}>{busy?'Guardando…':'Guardar avance y volver'}</button><span className="ml-2 text-xs">Solo en este navegador; todavía no importa datos.</span>{error&&<p role="alert">{error}</p>}</div>;
}
