import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

async function helper(path){const source=await readFile(new URL('../src/lib/'+path+'.ts',import.meta.url),'utf8');const output=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;return import('data:text/javascript;base64,'+Buffer.from(output).toString('base64'));}
const {importSource}=await helper('importSource');
const {forgetImportAttempt,isRevertedImportError}=await helper('importAttempt');
test('una confirmación revertida exige revisión nueva, no un reenvío automático',()=>{
  assert.equal(isRevertedImportError({response:{data:{code:'IMPORTACION_REVERTIDA'}}}),true);
  assert.equal(isRevertedImportError({response:{data:{message:'Otro conflicto'}}}),false);
  assert.equal(isRevertedImportError(null),false);
});
test('origen guarda solo referencia y conteos, no contenido ni filas excluidas',()=>{
  const result=importSource({origen:{archivo:'animales.xlsx',hoja:'Datos'},rows:[{nombre:'Privado'},{nombre:'Otro'}]},{1:true});
  assert.deepEqual(result,{archivo:'animales.xlsx',hoja:'Datos',filasLeidas:2,filasExcluidas:1});
  assert.equal(importSource(null,{}),undefined);
  assert.equal(JSON.stringify(result).includes('Privado'),false);
});
test('revertir libera solo las confirmaciones de esa carga sin borrar otra sesión',()=>{
  const data=new Map([['agromanager-import-one','reversed'],['agromanager-import-two','keep'],['another-key','reversed']]);
  const storage={get length(){return data.size;},key:index=>[...data.keys()][index],getItem:key=>data.get(key),removeItem:key=>data.delete(key)};
  forgetImportAttempt('reversed',storage);
  assert.deepEqual([...data.entries()],[['agromanager-import-two','keep'],['another-key','reversed']]);
});
test('bloquear sessionStorage no impide completar la reversión',()=>{
  assert.doesNotThrow(()=>forgetImportAttempt('reversed',{get length(){throw Error('Blocked');}}));
});
test('historial está conectado y revertir exige revisión, checkbox y motivo',async()=>{
  const page=await readFile(new URL('../src/pages/importaciones/ImportacionesPage.tsx',import.meta.url),'utf8');assert.match(page,/<ImportHistoryPanel\/>/);
  const panel=await readFile(new URL('../src/components/ui/ImportHistoryPanel.tsx',import.meta.url),'utf8');
  assert.match(panel,/importHistoryApi.review\(selected\)/);assert.match(panel,/review\.permitido/);assert.match(panel,/!accepted\|\|reason.trim\(\).length<5/);
  assert.match(panel,/lastRequest.current/);assert.match(panel,/Reintentar la misma reversión/);assert.match(panel,/forgetImportAttempt\(result.confirmacion\)/);
  assert.match(panel,/userId,page,filter/);assert.match(panel,/dark:/);assert.doesNotMatch(panel,/dangerouslySetInnerHTML/);
});
test('preparar la hoja captura archivo y hoja, sin subir el archivo al servidor',async()=>{
  const input=await readFile(new URL('../src/components/ui/WorkbookImportInput.tsx',import.meta.url),'utf8');
  assert.match(input,/origen:\{archivo:filename/);assert.doesNotMatch(input,/api.post|fetch\(/);
  for(const file of ['DomainImportModal','ProductionImportButton']){const source=await readFile(new URL('../src/components/ui/'+file+'.tsx',import.meta.url),'utf8');assert.match(source,/ImportSource/);}
});

test('la migración protege también las referencias lógicas escritas tras una espera',async()=>{
  const migration=await readFile(new URL('../../backend/prisma/migrations/20261230010000_add_import_history/migration.sql',import.meta.url),'utf8');
  assert.match(migration,/FOR KEY SHARE/);assert.match(migration,/ERRCODE = '23503'/);
  for(const table of ['AsignacionRecurso','AsignacionPermiso','ActividadMiembro','Evidencia'])assert.ok(migration.includes('ON "'+table+'"'));
  assert.match(migration,/IS NOT DISTINCT FROM/);assert.doesNotMatch(migration,/DELETE FROM|DROP TABLE|TRUNCATE/);
});
