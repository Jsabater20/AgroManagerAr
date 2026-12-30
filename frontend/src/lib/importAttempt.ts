export interface ImportAttempt { signature:string; key:string }
export function isRevertedImportError(cause:unknown):boolean {
  return (cause as {response?:{data?:{code?:string}}})?.response?.data?.code==='IMPORTACION_REVERTIDA';
}
export function forgetImportAttempt(key:string,storage?:Storage):void {
  try {
    storage??=typeof window!=='undefined'?window.sessionStorage:undefined;
    if(!storage)return;
    for(let index=storage.length-1;index>=0;index--){const name=storage.key(index);if(name?.startsWith('agromanager-import-')&&storage.getItem(name)===key)storage.removeItem(name);}
  }catch{return;}
}
export async function importAttempt(previous:ImportAttempt|null,payload:unknown,storage?:Pick<Storage,'getItem'|'setItem'>):Promise<ImportAttempt> {
  const signature=JSON.stringify(payload);
  if(previous?.signature===signature)return previous;
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(signature));
  const name='agromanager-import-'+Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('');
  let key:string|null=null;
  try { storage??=typeof window!=='undefined'?window.sessionStorage:undefined;key=storage?.getItem(name)??null; } catch { storage=undefined; }
  if(!key||!/^[-a-f0-9]{36}$/i.test(key))key=crypto.randomUUID();
  try {storage?.setItem(name,key);}catch{storage=undefined;}
  return {signature,key};
}
