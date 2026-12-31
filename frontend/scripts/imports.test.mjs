import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
import * as XLSX from 'xlsx';

const source = await readFile(new URL('../src/config/imports.ts',import.meta.url),'utf8');
const compiled = ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const { importGuides, visibleImports, templateRows,importsForSection } = await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));

test('cada sección ofrece sus plantillas e importadores sin destinos ajenos ni el duplicado de siembras',()=>{
  for(const guide of importGuides.filter(item=>item.id!=='siembras-historicas'))assert.ok(importsForSection(guide.section,true,[]).some(item=>item.id===guide.id),guide.id);
  assert.deepEqual(importsForSection('finanzas',true,[]).map(item=>item.id),['finanzas']);
  assert.deepEqual(importsForSection('siembras',true,[]).map(item=>item.id),['siembras','cosechas','aplicaciones']);
  assert.deepEqual(importsForSection('dashboard',true,[]),[]);
});

test('importar desde la sección mantiene los permisos del catálogo general',()=>{
  assert.deepEqual(importsForSection('ganado',false,[]),[]);
  assert.deepEqual(importsForSection('ganado',false,['Ganadería']).map(item=>item.id),['animales']);
  assert.deepEqual(importsForSection('siembras',false,['Siembras']).map(item=>item.id),['siembras','cosechas']);
  assert.deepEqual(importsForSection('siembras',false,['Insumos']).map(item=>item.id),['aplicaciones']);
});
const readerSource = await readFile(new URL('../src/lib/importSheet.ts',import.meta.url),'utf8');
const readerJs = ts.transpileModule(readerSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText.replace("'xlsx'",JSON.stringify(import.meta.resolve('xlsx')));
const { parseImportSheet } = await import('data:text/javascript;base64,'+Buffer.from(readerJs).toString('base64'));
test('lector rechaza más de 500 filas sin recortar silenciosamente',()=>{
  assert.throws(()=>parseImportSheet(XLSX.utils.json_to_sheet(Array.from({length:501},(_,index)=>({ nombre:'Animal '+index })))),/500/);
  assert.equal(parseImportSheet(XLSX.utils.json_to_sheet(Array.from({length:500},(_,index)=>({ nombre:'Animal '+index })))).length,500);
});
test('lector conserva números reales, caravanas textuales y fechas ISO',()=>{
  const sheet=XLSX.utils.json_to_sheet([{ caravana:'0000123',monto:15000,fecha:new Date('2026-12-01T00:00:00Z') }],{cellDates:true});
  sheet.B2.z='#,##0.00';
  const result=parseImportSheet(sheet)[0];
  assert.equal(result.caravana,'0000123');
  assert.equal(result.monto,15000);
  assert.equal(result.fecha,'2026-12-01');
});
test('lector rechaza hojas vacías',()=>assert.throws(()=>parseImportSheet(XLSX.utils.aoa_to_sheet([])),/500/));
test('lector interpreta fechas argentinas y rechaza fechas imposibles',()=>{
  assert.equal(parseImportSheet(XLSX.utils.json_to_sheet([{fecha:'01/12/2026'}]))[0].fecha,'2026-12-01');
  assert.throws(()=>parseImportSheet(XLSX.utils.json_to_sheet([{fecha:'31/02/2026'}])),/inválida/);
});
test('CSV conserva los ceros iniciales al leer como texto',()=>{
  const book=XLSX.read('caravana,fecha\n0000123,01/12/2026',{type:'string',raw:true});
  assert.equal(parseImportSheet(book.Sheets[book.SheetNames[0]])[0].caravana,'0000123');
});
test('catálogo sin IDs repetidos y con destinos válidos',()=>{
  assert.equal(new Set(importGuides.map(item=>item.id)).size,29);
  for(const item of importGuides) {
    assert.match(item.section,/^[a-z]+$/);
    assert.ok(item.action && item.note && Object.keys(item.example).length);
    const template=templateRows(item)[0];
    assert.ok(item.optional.every(key=>key in template));
    for(const [key,value] of Object.entries(item.example))assert.deepEqual(template[key],value);
  }
});
test('permisos: no muestra destinos sin acceso ni tareas rurales a miembros',()=>{
  assert.equal(visibleImports(false,[]).length,0);
  assert.equal(visibleImports(true,[]).length,29);
  assert.deepEqual(visibleImports(false,['Finanzas']).map(item=>item.id),['finanzas']);
  assert.ok(!visibleImports(false,['Tareas']).some(item=>item.id==='tareas'));
});
test('todas las plantillas hacen roundtrip Excel y CSV conservando encabezados',()=>{
  for(const guide of importGuides) {
    const rows=templateRows(guide);
    const book=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(rows),'Datos');
    const parsed=XLSX.read(XLSX.write(book,{bookType:'xlsx',type:'buffer'}),{type:'buffer'});
    assert.deepEqual(XLSX.utils.sheet_to_json(parsed.Sheets.Datos,{defval:''}),rows);
    const csv=XLSX.utils.sheet_to_csv(book.Sheets.Datos);
    const parsedCsv=XLSX.read(csv,{type:'string',raw:true});
    assert.deepEqual(Object.keys(XLSX.utils.sheet_to_json(parsedCsv.Sheets[parsedCsv.SheetNames[0]],{defval:''})[0]),Object.keys(rows[0]));
  }
});
test('plantillas agrícolas usan nombres de relaciones, no IDs no admitidos',()=>{
  const sow=templateRows(importGuides.find(item=>item.id==='siembras'))[0];
  assert.ok(sow.campo && sow.lote && sow.cultivo && sow.fecha);
  const harvest=templateRows(importGuides.find(item=>item.id==='cosechas'))[0];
  assert.ok(harvest.campo && harvest.lote && harvest.cultivo && harvest.fechaCosecha && harvest.kgHa);
  assert.ok(!('siembraId' in harvest));
  const application=templateRows(importGuides.find(item=>item.id==='aplicaciones'))[0];
  assert.ok(application.lote && application.cultivo && application.insumo);
});
test('caravanas de ejemplo conservan su tipo texto al exportar Excel',()=>{
  const row=templateRows(importGuides.find(item=>item.id==='animales'))[0];
  const sheet=XLSX.utils.json_to_sheet([row]);
  assert.ok(Object.values(sheet).some(cell=>cell?.v==='DEMO-001' && cell.t==='s'));
});
test('la navegación está conectada y el centro no escribe datos en el servidor',async()=>{
  const app=await readFile(new URL('../src/App.tsx',import.meta.url),'utf8');
  const sidebar=await readFile(new URL('../src/components/layout/Sidebar.tsx',import.meta.url),'utf8');
  const page=await readFile(new URL('../src/pages/importaciones/ImportacionesPage.tsx',import.meta.url),'utf8');
  assert.ok(app.includes('/org/:orgId/importaciones'));
  assert.ok(sidebar.includes('Importar mis planillas'));
  assert.ok(page.includes('downloadImportTemplate'));
  const template=await readFile(new URL('../src/lib/importTemplate.ts',import.meta.url),'utf8');
  assert.ok(template.includes('XLSX.writeFile'));
  const local=await readFile(new URL('../src/components/ui/SectionImports.tsx',import.meta.url),'utf8');
  assert.ok(local.includes('downloadImportTemplate'));
  assert.ok(local.includes('DomainImportModal'));
  assert.ok(!page.includes('api.post') && !page.includes('api.patch'));
});
