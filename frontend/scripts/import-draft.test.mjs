import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source=await readFile(new URL('../src/lib/importDraft.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {draftValue,pendingReview,draftScope,readImportDraft,writeImportDraft,deleteImportDraft,importDraftRetention}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));

test('retoma solo excluidas, conserva correcciones y números originales de fila, sin repetir importadas',()=>{
  const sheet={headers:['nombre'],columns:[],rows:[{nombre:'Importada'},{nombre:'Pendiente'},{nombre:'Otra pendiente'}],sourceRows:[8,12,15],cellIssues:[{},{},{}]};
  const original={sheet,excluded:{1:true,2:true},edits:{1:{nombre:'Corregida'}},done:1,attempt:{key:'anterior'},lastRequest:{key:'anterior'},uncertain:false};
  const copy=structuredClone(original);
  const draft=pendingReview(original);
  assert.deepEqual(draft.sheet.rows,[{nombre:'Pendiente'},{nombre:'Otra pendiente'}]);
  assert.deepEqual(draft.sheet.sourceRows,[12,15]);
  assert.deepEqual(draft.edits,{0:{nombre:'Corregida'},1:{}});
  assert.equal(draft.lastRequest,null);assert.equal(draft.attempt,null);assert.equal(draft.done,null);
  assert.deepEqual(original,copy);
  assert.equal(pendingReview({...original,excluded:{}}),null);
});
test('animales conserva lote por fila y permite nombre o caravana sin inventar identificaciones',()=>{
  const prepared={headers:['caravana'],columns:[],rows:[{caravana:'0001'},{nombre:'Nuevo'}],sourceRows:[2,3],cellIssues:[{},{}]};
  const draft=pendingReview({prepared,excluidas:{1:true},lotePorFila:{1:'17'},resultado:1});
  assert.deepEqual(draft.rows,[{nombre:'Nuevo'}]);assert.deepEqual(draft.lotePorFila,{0:'17'});assert.equal(draft.resultado,null);
  assert.deepEqual(pendingReview({prepared,excluidas:{1:true},resultado:1}).lotePorFila,{});
});
test('aísla usuario y establecimiento y restaura valores vacíos, cero y fechas',()=>{
  assert.notEqual(draftScope(1,3),draftScope(2,3));assert.notEqual(draftScope(1,3),draftScope(1,4));
  assert.throws(()=>draftScope(0,3));
  assert.equal(draftValue({peso:0},'peso',5),0);assert.equal(draftValue({nombre:''},'nombre','Otro'),'');
  assert.equal(draftValue(undefined,'nombre',()=> 'Fallback'),'Fallback');
});

function memoryIndexedDB() {
  const records=new Map();
  const db={close(){},transaction(){
    let aborted=false;let pending=0;let finished=false;
    const tx={abort(){aborted=true;queueMicrotask(()=>tx.onabort?.());},objectStore:()=>store};
    function enqueue(operation,request={}) {pending++;queueMicrotask(()=>{if(aborted)return;operation(request);pending--;queueMicrotask(()=>{if(!aborted&&!finished&&pending===0){finished=true;tx.oncomplete?.();}});});return request;}
    const store={get:key=>enqueue(request=>{request.result=structuredClone(records.get(key));request.onsuccess?.();}),put:value=>enqueue(()=>records.set(value.key,structuredClone(value))),delete:key=>enqueue(()=>records.delete(key)),openCursor:()=>enqueue(request=>{request.result=null;request.onsuccess?.();})};
    return tx;
  }};
  return {records,open(){const request={};queueMicrotask(()=>{request.result=db;request.onsuccess?.();});return request;}};
}
test('guarda y recupera atómicamente, rechaza escritura vieja y elimina solo la cuenta elegida',async()=>{
  const previous=globalThis.indexedDB;const memory=memoryIndexedDB();globalThis.indexedDB=memory;
  try {
    const key=draftScope(1,3);const other=draftScope(2,3);
    const saved=await writeImportDraft(key,{mapping:{caravana:'RP'},date:new Date('2026-12-30'),lastRequest:{key:'confirmacion-original'}});
    const restored=await readImportDraft(key);
    assert.equal(restored.saved,saved);assert.ok(restored.payload.date instanceof Date);assert.equal(restored.payload.lastRequest.key,'confirmacion-original');
    assert.equal(await readImportDraft(other),null);
    await assert.rejects(writeImportDraft(key,{mapping:{}},0),/otra pestaña/);
    const next=await writeImportDraft(key,{mapping:{peso:'PV'}},saved);assert.ok(next>saved);
    await writeImportDraft(other,{mapping:{}});
    await deleteImportDraft(key);assert.equal(await readImportDraft(key),null);assert.ok(await readImportDraft(other));
  }finally{globalThis.indexedDB=previous;}
});
test('un borrador vencido no se recupera y un navegador bloqueado no simula guardado exitoso',async()=>{
  const previous=globalThis.indexedDB;const memory=memoryIndexedDB();globalThis.indexedDB=memory;
  try {
    const key=draftScope(1,3);const saved=await writeImportDraft(key,{file:'datos'});
    assert.equal(memory.records.get(key).expires,saved+importDraftRetention);
    memory.records.get(key).expires=0;assert.equal(await readImportDraft(key),null);assert.equal(memory.records.has(key),false);
    globalThis.indexedDB=undefined;await assert.rejects(writeImportDraft(key,{}),/no permite/);
  }finally{globalThis.indexedDB=previous;}
});
test('los tres importadores guardan la confirmación antes de escribir y permiten guardar revisión',async()=>{
  for(const path of ['../src/components/ui/DomainImportModal.tsx','../src/pages/ganado/GanadoImportModal.tsx','../src/pages/maquinarias/MaquinariasImportModal.tsx']) {
    const text=await readFile(new URL(path,import.meta.url),'utf8');
    assert.match(text,/onCheckpoint\?\.\(snapshot\(\{uncertain:true\}\)\)/);
    assert.match(text,/draftValue\(draft,'lastRequest'/);assert.match(text,/ImportDraftSave/);
  }
});
