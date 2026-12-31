import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
import * as XLSX from 'xlsx';

const url = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const compile = source => ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const source = async path => readFile(new URL(path, import.meta.url), 'utf8');
const readerUrl = url(compile(await source('../src/lib/flexibleImport.ts')).replace("'xlsx'", JSON.stringify(import.meta.resolve('xlsx'))));
const domainUrl = url(compile(await source('../src/lib/domainImport.ts')).replace("'./flexibleImport'", JSON.stringify(readerUrl)));
const fieldsUrl = url(compile(await source('../src/lib/importFields.ts')));
const workspaceUrl = url(compile(await source('../src/lib/importWorkspace.ts')).replace("'./flexibleImport'", JSON.stringify(readerUrl)).replace("'./domainImport'", JSON.stringify(domainUrl)).replace("'./importFields'", JSON.stringify(fieldsUrl)));
const { readImportWorkbook, mappedValue } = await import(readerUrl);
const { domainSpecs } = await import(domainUrl);
const { importFieldsFor, suggestImportDestinations, prepareWorkspaceSheet, scanWorkspaceWorkbook, workspaceFileIssue } = await import(workspaceUrl);
const allowed = ['animales', 'maquinarias', ...Object.keys(domainSpecs)];

test('reutiliza los contratos de los 29 destinos sin duplicar sus encabezados', () => {
  assert.equal(allowed.length, 29);
  assert.ok(importFieldsFor('animales').some(field => field.id === 'caravana'));
  assert.ok(importFieldsFor('maquinarias').some(field => field.id === 'patente'));
  for (const mode of Object.keys(domainSpecs)) assert.equal(importFieldsFor(mode), domainSpecs[mode].fields);
});
test('todos los destinos visibles del catálogo tienen un contrato reconocido por el analizador',async()=>{
  const configUrl=url(compile(await source('../src/config/imports.ts')));
  const {importGuides}=await import(configUrl);
  for(const guide of importGuides)assert.ok(importFieldsFor(guide.id).length,'Contrato faltante: '+guide.id);
});
test('reconoce campos y lotes con encabezados habituales sin confundir el campo padre con el lote',()=>{
  for(const [values,mode] of [
    [{Campo:'La Esperanza','Hectáreas':150},'campos'],
    [{'Nombre del campo':'La Esperanza',Has:150},'campos'],
    [{Campo:'La Esperanza',Lote:'Norte',Has:25},'lotes'],
    [{Establecimiento:'La Esperanza',Potrero:'Sur','Superficie ha':25},'lotes'],
  ])assert.equal(suggestImportDestinations(XLSX.utils.json_to_sheet([values]),allowed)[0].mode,mode);
});
test('lee CSV con tildes y ñ sin perder la columna Campaña ni los ceros iniciales',()=>{
  const bytes=new TextEncoder().encode('Campaña;Cultivo;caravana\n2025/2026;Maíz;000123\n').buffer;
  const book=readImportWorkbook(bytes,'Siembras.csv');
  const prepared=prepareWorkspaceSheet(book.Sheets[book.SheetNames[0]],1,'Siembras.csv','Datos');
  assert.ok(prepared.headers.includes('Campaña'));
  assert.equal(prepared.rows[0].Cultivo,'Maíz');
  assert.equal(prepared.rows[0].caravana,'000123');
  const latin=new Uint8Array([...Buffer.from('Campa','ascii'),241,...Buffer.from('a;Cultivo\n2025/2026;Ma','ascii'),237,...Buffer.from('z\n','ascii')]).buffer;
  const old=readImportWorkbook(latin,'Excel antiguo.csv');
  assert.ok(prepareWorkspaceSheet(old.Sheets[old.SheetNames[0]],1,'Excel antiguo.csv','Datos').headers.includes('Campaña'));
});
test('los accesos de Campos reutilizan el importador existente y no escriben al abrirlos',async()=>{
  const component=await source('../src/components/campos/CamposImportActions.tsx');
  assert.match(component,/Importar campos/);assert.match(component,/Importar lotes/);
  assert.match(component,/if\(!owner\)return null/);assert.match(component,/<DomainImportModal/);
  assert.doesNotMatch(component,/api\.post|camposApi\.create|addLote\(/);
  assert.match(await source('../src/pages/campos/CamposPage.tsx'),/<CamposImportActions/);
  assert.match(await source('../src/pages/campos/CampoDetailPage.tsx'),/<CamposImportActions key=\{campo.id\} campo=\{campo\}/);
});

test('analiza varias hojas y archivos manteniendo el origen y la muestra acotada', () => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Mi rodeo'], [], ['caravana', 'especie', 'sexo', 'categoria'], ['000123', 'BOVINO', 'HEMBRA', 'VACA']]), 'Rodeo');
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(Array.from({ length: 8 }, (_, index) => ({ concepto: 'Compra ' + index, monto: 1250.5, fecha: '2026-12-01', tipo: 'EGRESO', categoria: 'INSUMO' }))), 'Gastos');
  const bytes = XLSX.write(book, { type: 'array', bookType: 'xlsx' });
  const scans = scanWorkspaceWorkbook(readImportWorkbook(bytes, 'Mi campo.xlsx'), 'Mi campo.xlsx', allowed);
  assert.equal(scans.length, 2);
  assert.equal(scans[0].headerRow, 3);
  assert.equal(scans[0].suggestions[0].mode, 'animales');
  assert.equal(scans[1].suggestions[0].mode, 'finanzas');
  assert.equal(scans[1].count, 8);
  assert.equal(scans[1].preview.rows.length, 3);
  assert.deepEqual(scans[0].preview.origen, { archivo: 'Mi campo.xlsx', hoja: 'Rodeo' });
  const csv = new TextEncoder().encode('patente;marca;modelo;nombre;tipo\nAA123BB;Marca;Modelo;Tractor;TRACTOR').buffer;
  const other = scanWorkspaceWorkbook(readImportWorkbook(csv, 'Equipos.csv'), 'Equipos.csv', allowed);
  assert.equal(other[0].suggestions[0].mode, 'maquinarias');
  assert.equal(other[0].count, 1);
  assert.equal(other[0].preview.origen.archivo, 'Equipos.csv');
});

test('las sugerencias respetan los destinos autorizados y no adivinan con una sola columna genérica', () => {
  const financial = XLSX.utils.json_to_sheet([{ concepto: 'Gasoil', monto: 10, tipo: 'EGRESO', fecha: '2026-12-01' }]);
  assert.ok(suggestImportDestinations(financial, ['finanzas']).every(item => item.mode === 'finanzas'));
  assert.deepEqual(suggestImportDestinations(financial, []), []);
  assert.deepEqual(suggestImportDestinations(XLSX.utils.json_to_sheet([{ fecha: '2026-12-01' }]), allowed), []);
});

test('una hoja vacía o demasiado grande no impide analizar las otras', () => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([]), 'Ayuda');
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(Array.from({ length: 501 }, (_, index) => ({ nombre: 'Animal ' + index, especie: 'BOVINO' }))), 'Demasiados');
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([{ caravana: '0001', especie: 'BOVINO', sexo: 'HEMBRA' }]), 'Válidos');
  const scans = scanWorkspaceWorkbook(book, 'Datos.xlsx', allowed);
  assert.ok(scans[0].error);
  assert.match(scans[1].error, /500/);
  assert.equal(scans[2].error, '');
  assert.equal(scans[2].count, 1);
});

test('repreparar con la fila elegida conserva identidad, ceros iniciales y formato regional', () => {
  const worksheet = XLSX.utils.aoa_to_sheet([['Planilla propia'], ['caravana', 'peso'], ['0000123', '1.250,50']]);
  const prepared = prepareWorkspaceSheet(worksheet, 2, 'Rodeo.xlsx', 'Norte');
  assert.equal(mappedValue(prepared.rows[0], prepared.headers[0], 'text', 'argentina'), '0000123');
  assert.equal(mappedValue(prepared.rows[0], prepared.headers[1], 'number', 'argentina'), '1250.5');
  assert.deepEqual(prepared.sourceRows, [3]);
  assert.throws(() => prepareWorkspaceSheet(worksheet, 100, 'Rodeo.xlsx', 'Norte'), /encabezados/);
});

test('limita memoria por cantidad y tamaño acumulado sin confundirlo con el plan', () => {
  assert.equal(workspaceFileIssue([], [{ size: 20 * 1024 * 1024 }]), '');
  assert.match(workspaceFileIssue([{ size: 10 * 1024 * 1024 }], [{ size: 11 * 1024 * 1024 }]), /20 MB/);
  assert.match(workspaceFileIssue(Array.from({ length: 5 }, () => ({ size: 1 })), [{ size: 1 }]), /5 archivos/);
});

test('el centro abre los importadores existentes y no introduce otro endpoint de escritura', async () => {
  const page = await source('../src/pages/importaciones/ImportacionesPage.tsx');
  const workspace = await source('../src/components/ui/ImportWorkspace.tsx');
  const review = await source('../src/components/ui/ImportWorkspaceReview.tsx');
  assert.match(page, /<ImportWorkspace/);
  assert.match(workspace, /type="file" multiple/);
  assert.match(workspace, /mode: ''/);
  assert.match(workspace, /scanWorkspaceWorkbook/);
  assert.match(workspace, /antes de confirmar/);
  assert.match(review, /GanadoImportModal/);
  assert.match(review, /MaquinariasImportModal/);
  assert.match(review, /DomainImportModal/);
  for (const path of ['../src/pages/ganado/GanadoImportModal.tsx', '../src/pages/maquinarias/MaquinariasImportModal.tsx', '../src/components/ui/DomainImportModal.tsx']) {
    const modal = await source(path);
    assert.match(modal, /initialSheet/);
    assert.match(modal, /onComplete\?\./);
    assert.match(modal, /WorkbookImportInput/);
  }
  assert.doesNotMatch(workspace, /api\.post|fetch\(|localStorage|sessionStorage/);
});

const responses = {
  camposApi: [{ id: 1, nombre: 'Campo', lotes: [{ id: 2, nombre: 'Norte' }] }],
  cultivosApi: [{ id: 3, nombre: 'Maíz' }],
  campaniasApi: [{ id: 4, nombre: '2026', fechaInicio: '2026-01-01' }],
  siembrasApi: [{ id: 5, lote: { nombre: 'Norte', campo: { nombre: 'Campo' } }, tipoCultivo: { nombre: 'Maíz' }, fechaSiembra: '2026-01-01' }],
  insumosApi: [{ id: 6, nombre: 'Urea', unidad: 'kg' }],
  ganadoApi: [{ id: 7, nombre: null, caravana: '0001', especie: 'BOVINO', sexo: 'HEMBRA' }],
  finanzasApi:[{id:22,concepto:'Gasoil',tipo:'EGRESO',moneda:'ARS',monto:1000,fecha:'2025-02-01',origen:'MANUAL'},{id:23,concepto:'USD',tipo:'EGRESO',moneda:'USD',monto:1000,fecha:'2025-02-01'}],
  maquinariasApi: [{ id: 8, nombre: 'Tractor' }],
  avicolaApi: [{ id: 9, nombre: 'Postura', activo: true }, { id: 10, nombre: 'Archivado', activo: false }],
  frutihorticulturaApi: [{ id: 11, nombre: 'Tomates', campo: { nombre: 'Campo' }, fechaInicio: '2026-01-01' }],
  yerbaApi: [{ id: 12, nombre: 'Cuadro', campo: { nombre: 'Campo' } }],
};
const calls = [];
globalThis.__workspaceTestApis = Object.fromEntries(Object.entries(responses).map(([name, values]) => [name, {
  getAll: async () => { calls.push(name); return values; },
  getLotes: async () => { calls.push(name + '.getLotes'); return [{ id: 13, nombre: 'Rodeo' }]; },
}]));
globalThis.__workspaceTestApis.organizacionesApi = { obtenerMiembros:async()=>[{id:20,activo:true,usuario:{nombre:'Ana',email:'ana@example.com'}}], obtenerMiembroActual: async id => { calls.push('miembro:' + id); return { campos: [{ id: 20, nombre: 'Solo asignado' }] }; } };
const apiStubs = url(Object.keys(globalThis.__workspaceTestApis).map(name => `export const ${name} = globalThis.__workspaceTestApis.${name};`).join('\n')+'\nexport const listActividades=async()=>[{id:21,titulo:"Revisar",fechaInicio:"2025-02-01"}];');
const identityUrl = url(compile(await source('../src/lib/animalIdentity.ts')));
const siembrasUrl = url(compile(await source('../src/lib/siembraImportChoices.ts')));
const apiCode = compile(await source('../src/api/import-workspace.api.ts'))
  .replace(/'\.\/[^']+\.api'/g, JSON.stringify(apiStubs))
  .replace("'../lib/animalIdentity'", JSON.stringify(identityUrl))
  .replace("'../lib/siembraImportChoices'", JSON.stringify(siembrasUrl));
const { loadWorkspaceImportContext } = await import(url(apiCode));

test('Free puede importar siembras sin consultar campañas Pro ni descartar esa columna a escondidas',async()=>{
  calls.length=0;
  const result=await loadWorkspaceImportContext('siembras-historicas',true,3,false);
  assert.ok(calls.includes('camposApi'));
  assert.ok(calls.includes('cultivosApi'));
  assert.ok(calls.includes('siembrasApi'));
  assert.ok(!calls.includes('campaniasApi'));
  assert.deepEqual(result.context.choices.campania,[]);
  const {domainRelationProblems}=await import(domainUrl);
  const issues=domainRelationProblems('siembras-historicas',[{lote:'Norte',cultivo:'Maíz',fecha:'2010-01-01',estado:'Cosechada',campania:'2009/2010'}],result.context);
  assert.ok(issues.some(problem=>problem.field.id==='campania'));
});

const {orderImportSheets,pendingDependencies}=await import(url(compile(await source('../src/lib/importDependencies.ts'))));
const relationUrl=url(compile(await source('../src/lib/importRelationReview.ts')).replace("'./domainImport'",JSON.stringify(domainUrl)).replace("'./flexibleImport'",JSON.stringify(readerUrl)).replace("'./importWorkspace'",JSON.stringify(workspaceUrl)));
const {reviewImportRelations,assignImportRelation,importProvider,matchingProviders,manualImportSheet}=await import(relationUrl);
test('vincula nombres entre archivos sin fabricar IDs ni resolver ambigüedades automáticamente',()=>{
  const sheet=prepareWorkspaceSheet(XLSX.utils.json_to_sheet([{nombre:'Postura'}]),1,'Galpones.xlsx','Datos');
  const provider=importProvider('source-1','Galpones.xlsx · Datos','galpones',sheet,'argentina',false);
  assert.equal(matchingProviders('galpon','postura',[provider]).length,1);
  assert.equal(matchingProviders('insumo','Postura',[provider]).length,0);
  assert.equal(provider.confirmed,false);
  assert.equal(matchingProviders('galpon','Postura',[provider,{...provider,sourceId:'otra'}]).length,2);
  const manual=manualImportSheet('galpones');
  assert.deepEqual(manual.rows,[{}]);
  assert.ok(manual.headers.includes('nombre'));
});
const editsUrl=url(compile(await source('../src/lib/importEdits.ts')));
const {importRowStatus}=await import(editsUrl);
test('clasifica los motivos de revisión sin confundir opcionales con errores ni relaciones con duplicados',()=>{
  assert.equal(importRowStatus('',false,true),'optional');
  assert.equal(importRowStatus('',false,false),'ready');
  assert.equal(importRowStatus('Falta Fecha',false,false),'required');
  assert.equal(importRowStatus('más de una coincidencia',false,false),'relation');
  assert.equal(importRowStatus('Registro repetido',false,false),'duplicate');
  assert.equal(importRowStatus('Fecha inválida',false,false),'format');
  assert.equal(importRowStatus('Plan Free: cupo superado',false,false),'quota');
  assert.equal(importRowStatus('Dato incompatible',false,false),'incompatible');
  assert.equal(importRowStatus('Falta Fecha',true,false),'excluded');
});
test('agrupa relaciones ausentes y ambiguas y asigna solo las filas confirmadas',()=>{
  const sheet=prepareWorkspaceSheet(XLSX.utils.json_to_sheet([{galpon:'Nuevo',fecha:'2026-12-01',avesPresentes:10},{galpon:'Nuevo',fecha:'2026-12-02',avesPresentes:10},{galpon:'Postura',fecha:'2026-12-03',avesPresentes:10}]),1,'Aves.xlsx','Datos');
  const context={choices:{galpon:[{id:1,nombre:'Postura'},{id:2,nombre:'Postura'}]}};
  const issues=reviewImportRelations('registros-avicolas',sheet,'argentina',context);
  assert.equal(issues.length,2);
  assert.deepEqual(issues[0].rows,[0,1]);
  assert.equal(issues[1].ambiguous,true);
  const changed=assignImportRelation(sheet,issues[0].column,issues[0].rows,'Postura · #1');
  assert.equal(sheet.rows[0][issues[0].column],'Nuevo');
  assert.equal(changed.rows[0][issues[0].column],'Postura · #1');
  assert.equal(changed.rows[2][issues[0].column],'Postura');
  assert.equal(reviewImportRelations('registros-avicolas',changed,'argentina',context).length,1);
});
test('ordena dependencias sin mutar hojas ni inventar destinos ausentes',()=>{
  const sheets=[{id:'a',mode:'aplicaciones',selected:true},{id:'c',mode:'cosechas',selected:true},{id:'s',mode:'siembras',selected:true},{id:'i',mode:'insumos',selected:true}];
  const before=structuredClone(sheets);
  const result=orderImportSheets(sheets).map(sheet=>sheet.id);
  assert.ok(result.indexOf('s')<result.indexOf('a'));
  assert.ok(result.indexOf('i')<result.indexOf('a'));
  assert.ok(result.indexOf('s')<result.indexOf('c'));
  assert.deepEqual(sheets,before);
  assert.deepEqual(pendingDependencies(sheets[0],[sheets[0]]),[]);
});
test('las hojas confirmadas o excluidas no bloquean otras revisiones',()=>{
  const child={id:'daily',mode:'registros-avicolas',selected:true};
  assert.equal(pendingDependencies(child,[{id:'parent',mode:'galpones',selected:true}]).length,1);
  assert.deepEqual(pendingDependencies(child,[{id:'parent',mode:'galpones',selected:true,confirmed:1}]),[]);
  assert.deepEqual(pendingDependencies(child,[{id:'parent',mode:'galpones',selected:false}]),[]);
});
test('ordena campos, producciones y trabajos sobre siembras históricas sin perder hojas',()=>{
  const modes=['costos-reales','trabajos','siembras-historicas','lotes','cosechas-fruti','cultivos','cosechas-yerba','cuadros','tareas','campos','finanzas'];
  const sheets=modes.map(mode=>({id:mode,mode,selected:true}));
  const ordered=orderImportSheets(sheets).map(item=>item.mode);
  for(const [parent,child] of [['campos','cultivos'],['campos','cuadros'],['campos','tareas'],['cultivos','cosechas-fruti'],['cuadros','cosechas-yerba'],['siembras-historicas','trabajos'],['trabajos','costos-reales'],['finanzas','costos-reales']])assert.ok(ordered.indexOf(parent)<ordered.indexOf(child),parent+' antes de '+child);
  assert.equal(ordered.length,modes.length);
});

test('prepara destinos para los 29 importadores usando las APIs existentes', async () => {
  for (const mode of allowed) assert.ok(await loadWorkspaceImportContext(mode, true, 3));
  const animals = await loadWorkspaceImportContext('animales', true, 3);
  assert.equal(animals.animales[0].caravana, '0001');
  assert.equal(animals.lotes[0].id, 13);
  const avicola = await loadWorkspaceImportContext('registros-avicolas', true, 3);
  assert.deepEqual(avicola.context.choices.galpon.map(item => item.id), [9]);
  const siembras = await loadWorkspaceImportContext('siembras', true, 3);
  assert.equal(siembras.context.choices.lote[0].parentId, 1);
  assert.equal(siembras.context.choices.campania[0].id, 4);
  const tambo = await loadWorkspaceImportContext('tambo', true, 3);
  assert.ok(tambo.context.choices.animal[0].aliases.includes('0001'));
});

test('un miembro usa sus campos asignados sin consultar el listado general de campos', async () => {
  calls.length = 0;
  const data = await loadWorkspaceImportContext('finanzas', false, 3);
  assert.equal(data.context.member, true);
  assert.deepEqual(data.context.choices.campo, [{ id: 20, nombre: 'Solo asignado' }]);
  assert.deepEqual(calls, ['miembro:3']);
});

test('no reemplaza errores de permisos por destinos vacíos', async () => {
  const original = globalThis.__workspaceTestApis.maquinariasApi.getAll;
  globalThis.__workspaceTestApis.maquinariasApi.getAll = async () => { throw new Error('Acceso revocado'); };
  try { await assert.rejects(loadWorkspaceImportContext('maquinarias', false, 3), /Acceso revocado/); }
  finally { globalThis.__workspaceTestApis.maquinariasApi.getAll = original; }
});

const quotaApiStub=url('export const api={post:async()=>({data:globalThis.__quotaTestResult})};');
const quotaApiCode=compile(await source('../src/api/import-quota.api.ts')).replace("'./client'",JSON.stringify(quotaApiStub));
const {quotaRequest,ensureImportQuota}=await import(url(quotaApiCode));
test('trabajos, lluvias y costos usan destinos explícitos y conservan sus relaciones',async()=>{
  const work=await loadWorkspaceImportContext('trabajos',true,3);
  assert.equal(work.context.choices.miembro[0].id,20);
  assert.ok(work.context.choices.recurso.some(item=>item.resourceType==='CAMPO'));
  assert.ok(work.context.choices.recurso.some(item=>item.resourceType==='LOTE'));
  const costs=await loadWorkspaceImportContext('costos-reales',true,3);
  assert.equal(costs.context.choices.actividad.length,1);
  assert.deepEqual(costs.context.choices.movimiento.map(item=>item.id),[22]);
  const rain=await loadWorkspaceImportContext('lluvias',true,3);
  assert.equal(rain.context.choices.lote[0].parentId,1);
  for(const mode of ['trabajos','lluvias','costos-estimados','costos-reales'])await assert.rejects(loadWorkspaceImportContext(mode,false,3),/owner/);
  assert.deepEqual(quotaRequest('trabajos',[{estado:'PENDIENTE'},{estado:'COMPLETADA'}]),{modulo:'trabajos',cantidad:2,grupos:[],activas:1});
});
test('la revisión de recursos no mezcla un campo y un equipo con el mismo nombre',()=>{
  const sheet=prepareWorkspaceSheet(XLSX.utils.json_to_sheet([{recursoTipo:'CAMPO',recurso:'Nuevo'},{recursoTipo:'MAQUINARIA',recurso:'Nuevo'}]),1,'Trabajos.xlsx','Datos');
  const issues=reviewImportRelations('trabajos',sheet,'argentina',{choices:{recurso:[{id:1,nombre:'Campo',resourceType:'CAMPO'},{id:1,nombre:'Tractor',resourceType:'MAQUINARIA'}]}});
  assert.equal(issues.length,2);
  assert.deepEqual(issues[0].rows,[0]);
  assert.deepEqual(issues[1].rows,[1]);
  assert.equal(issues[0].options[0].resourceType,'CAMPO');
  assert.equal(issues[1].options[0].resourceType,'MAQUINARIA');
});
test('la consulta de cupo envía solo conteos y destinos, sin información personal de las filas',async()=>{
  assert.deepEqual(quotaRequest('cosechas-fruti',[{cultivoId:8,observaciones:'privado'},{cultivoId:8},{cultivoId:9}]),{modulo:'cosechas-fruti',cantidad:3,grupos:[{destinoId:8,cantidad:2},{destinoId:9,cantidad:1}]});
  globalThis.__quotaTestResult={permitido:false};
  await assert.rejects(ensureImportQuota('animales',[{caravana:'001'}]),error=>error.response.status===409);
  globalThis.__quotaTestResult={permitido:true};
  await ensureImportQuota('animales',[{caravana:'001'}]);
});
test('reintentar una respuesta incierta conserva idempotencia sin exigir cupo adicional',async()=>{
  const domain=await source('../src/components/ui/DomainImportModal.tsx');
  assert.match(domain,/if\(!retry\)await ensureImportQuota/);
  for(const path of ['../src/pages/ganado/GanadoImportModal.tsx','../src/pages/maquinarias/MaquinariasImportModal.tsx'])assert.match(await source(path),/if\(!retryOriginal\)await ensureImportQuota/);
});
