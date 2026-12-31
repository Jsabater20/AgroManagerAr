import type { PreparedSheet } from './flexibleImport';
export type ImportReviewDraft = Record<string, unknown>;
export interface ImportDraftProps {
  draft?: ImportReviewDraft;
  onCheckpoint?: (draft: ImportReviewDraft) => Promise<void>;
  onSaveDraft?: (draft: ImportReviewDraft) => Promise<void>;
}
export function draftValue<Value>(draft: ImportReviewDraft | undefined, key: string, fallback: Value | (() => Value)): Value {
  return draft && Object.hasOwn(draft,key) ? draft[key] as Value : typeof fallback === 'function' ? (fallback as () => Value)() : fallback;
}
export function pendingReview(draft: ImportReviewDraft): ImportReviewDraft | null {
  const sheet=(draft.sheet??draft.prepared) as PreparedSheet | undefined;
  if(!sheet)return null;
  const excluded=(draft.excluded??draft.excluidas??{}) as Record<number,boolean>;
  const indices=sheet.rows.map((_row,index)=>index).filter(index=>excluded[index]);
  if(!indices.length)return null;
  const edits=(draft.edits??{}) as Record<number,Record<string,string>>;
  const lots=(draft.lotePorFila??{}) as Record<number,string>;
  const prepared={...sheet,rows:indices.map(index=>sheet.rows[index]),sourceRows:indices.map(index=>sheet.sourceRows[index]),cellIssues:indices.map(index=>sheet.cellIssues[index]??{})};
  return {...draft,sheet:prepared,prepared,rows:prepared.rows,edits:Object.fromEntries(indices.map((index,next)=>[next,edits[index]??{}])),lotePorFila:Object.fromEntries(indices.flatMap((index,next)=>lots[index]===undefined?[]:[[next,lots[index]]])),excluded:{},excluidas:{},done:null,resultado:null,attempt:null,lastRequest:null,uncertain:false};
}

export const importDraftRetention=7*24*60*60*1000;
export function draftScope(user:number,org:number):string {
  if(!Number.isSafeInteger(user)||user<=0||!Number.isSafeInteger(org)||org<=0)throw Error('No se pudo verificar la cuenta del borrador.');
  return `workspace:${user}:${org}`;
}
interface DraftEnvelope { key:string; version:1; expires:number; saved:number; payload:unknown }
function openDraftDatabase():Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    if(typeof indexedDB==='undefined'){reject(Error('Este navegador no permite guardar borradores.'));return;}
    const request=indexedDB.open('agromanager-import-drafts',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('drafts',{keyPath:'key'});
    request.onsuccess=()=>{
      const db=request.result;const tx=db.transaction('drafts','readwrite');const cursor=tx.objectStore('drafts').openCursor();
      cursor.onsuccess=()=>{const item=cursor.result;if(!item)return;if(item.value.expires<=Date.now())item.delete();item.continue();};
      tx.oncomplete=()=>resolve(db);tx.onerror=()=>{db.close();reject(Error('No se pudo preparar el guardado local.'));};tx.onabort=()=>{db.close();reject(Error('El guardado local no está disponible.'));};
    };
    request.onerror=()=>reject(Error('No se pudo abrir el guardado local de borradores.'));
    request.onblocked=()=>reject(Error('Cerrá las otras pestañas para habilitar los borradores.'));
  });
}
export async function readImportDraft<Payload>(key:string):Promise<{payload:Payload;saved:number}|null> {
  const db=await openDraftDatabase();
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction('drafts','readwrite');const store=tx.objectStore('drafts');const request=store.get(key);
    let result:{payload:Payload;saved:number}|null=null;
    request.onsuccess=()=>{const envelope=request.result as DraftEnvelope|undefined;if(!envelope)return;if(envelope.key!==key||envelope.version!==1||!Number.isFinite(envelope.saved)||!Number.isFinite(envelope.expires)||envelope.expires<=Date.now()){store.delete(key);return;}result={payload:envelope.payload as Payload,saved:envelope.saved};};
    tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(Error('No se pudo recuperar el borrador.'));tx.onabort=()=>reject(Error('La lectura del borrador se interrumpió.'));
  });}finally{db.close();}
}
export async function writeImportDraft(key:string,payload:unknown,expected=0):Promise<number> {
  const db=await openDraftDatabase();const saved=Math.max(Date.now(),expected+1);
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction('drafts','readwrite');
    const store=tx.objectStore('drafts');const request=store.get(key);let conflict=false;
    request.onsuccess=()=>{if((request.result?.saved??0)!==expected){conflict=true;tx.abort();return;}store.put({key,version:1,saved,expires:saved+importDraftRetention,payload} satisfies DraftEnvelope);};
    tx.oncomplete=()=>resolve(saved);tx.onerror=()=>reject(Error('No se pudo guardar. Puede faltar espacio en este navegador.'));tx.onabort=()=>reject(Error(conflict?'El borrador cambió en otra pestaña. Recuperalo antes de sobrescribirlo.':'El guardado se interrumpió. Conservá tus archivos y descargá los pendientes.'));
  });}finally{db.close();}
}
export async function deleteImportDraft(key:string):Promise<void> {
  const db=await openDraftDatabase();
  try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('drafts','readwrite');tx.objectStore('drafts').delete(key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(Error('No se pudo eliminar el borrador.'));tx.onabort=()=>reject(Error('La eliminación se interrumpió.'));});}finally{db.close();}
}
