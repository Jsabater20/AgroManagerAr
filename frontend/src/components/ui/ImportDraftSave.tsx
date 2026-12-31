import { useState } from 'react';
import type { ImportReviewDraft } from '../../lib/importDraft';
export default function ImportDraftSave({disabled,snapshot,save}:{disabled:boolean;snapshot:()=>ImportReviewDraft;save?:(draft:ImportReviewDraft)=>Promise<void>}) {
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  if(!save)return null;
  return <div className="my-3 rounded-xl border border-sky-400 bg-sky-50 p-3 text-sm text-sky-950 dark:bg-sky-950 dark:text-sky-100"><p>Guardá las columnas, correcciones y pendientes para retomar en este navegador. No se importará nada al guardar un borrador.</p><button disabled={disabled||busy} type="button" className="mt-2 rounded-lg border px-3 py-2 font-semibold disabled:opacity-50" onClick={async()=>{setBusy(true);setError('');try{await save(snapshot());}catch{setError('No se pudo guardar el borrador. No cierres: descargá los pendientes o reintentá.');}finally{setBusy(false);}}}>{busy?'Guardando…':'Guardar avance y volver'}</button>{error&&<p role="alert">{error}</p>}</div>;
}
