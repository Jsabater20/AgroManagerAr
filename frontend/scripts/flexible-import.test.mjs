import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
import * as XLSX from 'xlsx';

const source=await readFile(new URL('../src/lib/flexibleImport.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText.replace("'xlsx'",JSON.stringify(import.meta.resolve('xlsx')));
const { readImportWorkbook,prepareImportSheet,suggestHeaderRow,suggestColumns,importDate,importNumber,mappedValue,validateImportContainer }=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const fields=[{id:'nombre',aliases:['animal']},{id:'caravana',aliases:['caravana','rp'],ambiguousAliases:['rp']},{id:'peso',aliases:['peso vivo','pv']}];
const editSource=await readFile(new URL('../src/lib/importEdits.ts',import.meta.url),'utf8');
const editCompiled=ts.transpileModule(editSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {overlayEdits,bulkImportEdit,importSelection}=await import('data:text/javascript;base64,'+Buffer.from(editCompiled).toString('base64'));
test('ediciones superpuestas conservan la planilla original y admiten vacíos explícitos',()=>{
  const raw=[{nombre:'Vaca',peso:'200'}];
  const edited=overlayEdits(raw,{0:{peso:''}});
  assert.equal(edited[0].peso,'');
  assert.equal(raw[0].peso,'200');
});
test('edición masiva completa solo vacíos de filas incluidas',()=>{
  const rows=[{especie:''},{especie:'OVINO'},{especie:''}];
  const edits=bulkImportEdit(rows,{2:true},{},'especie','BOVINO','empty','');
  assert.deepEqual(edits,{0:{especie:'BOVINO'}});
});
test('reemplazo por valor exacto no modifica otros grupos',()=>{
  const rows=[{tipo:'Tract.'},{tipo:'SEMBRADORA'},{tipo:'Tract.'}];
  assert.deepEqual(bulkImportEdit(rows,{2:true},{},'tipo','TRACTOR','matching','Tract.'),{0:{tipo:'TRACTOR'}});
});
test('vaciar un opcional no borra otras correcciones',()=>{
  const rows=[{peso:'200',nombre:'Vaca'}];
  const edits={0:{nombre:'Otra'}};
  const result=bulkImportEdit(rows,{},edits,'peso','','included','');
  assert.deepEqual(result,{0:{nombre:'Otra',peso:''}});
  assert.deepEqual(edits,{0:{nombre:'Otra'}});
});
test('selección distingue filas listas de errores y exclusiones',()=>{
  const rows=[{nombre:'Vaca'},{nombre:''},{nombre:'Toro'}];
  const result=importSelection(rows,{2:true},row=>row.nombre?'':'Falta nombre');
  assert.deepEqual(result,{ready:[0],pending:[1,2]});
});
test('corregir un obligatorio habilita la fila sin rellenar opcionales',()=>{
  const rows=overlayEdits([{nombre:'',peso:''}],{0:{nombre:'Vaca'}});
  assert.deepEqual(importSelection(rows,{},row=>row.nombre?'':'Falta nombre'),{ready:[0],pending:[]});
  assert.equal(rows[0].peso,'');
});
test('refrescar los datos guardados no vuelve a exportar como pendientes las filas importadas',()=>{
  const rows=[{nombre:'Vaca'},{nombre:'Toro'}];
  assert.deepEqual(importSelection(rows,{1:true},()=>'Ya existe',true),{ready:[0],pending:[1]});
});
test('la edición y descarga no escriben en el backend',async()=>{
  const ui=await readFile(new URL('../src/components/ui/ImportRowEditor.tsx',import.meta.url),'utf8');
  assert.ok(ui.includes('selection.pending.map'));
  assert.ok(ui.includes('props.downloadDisabled??disabled'));
  assert.ok(!ui.includes('api.post')&&!ui.includes('fetch('));
});
const bytesOf=book=>XLSX.write(book,{type:'array',bookType:'xlsx',compression:true});
test('utiliza la versión corregida y fijada de SheetJS',()=>assert.equal(XLSX.version,'0.20.3'));
test('muestra hojas y detecta encabezados tras títulos; conserva números de fila',()=>{
  const book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['Ayuda']]),'Instrucciones');
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['Mi rodeo'],[],['Nombre','Caravana','PV'],['Vaca','00012','1.250,50'],[],['Toro','00013',850]]),'Rodeo');
  const read=readImportWorkbook(bytesOf(book),'rodeo.xlsx');
  assert.deepEqual(read.SheetNames,['Instrucciones','Rodeo']);
  assert.equal(suggestHeaderRow(read.Sheets.Rodeo,fields),3);
  const sheet=prepareImportSheet(read.Sheets.Rodeo,3);
  assert.deepEqual(sheet.sourceRows,[4,6]);
  assert.equal(sheet.rows[0].Caravana,'00012');
  assert.equal(sheet.rows[1].PV,850);
});
test('reconoce CSV con separador argentino y conserva identificaciones',()=>{
  const bytes=new TextEncoder().encode('Nombre;Caravana;PV\nVaca;00012;1.250,50').buffer;
  const book=readImportWorkbook(bytes,'rodeo.csv');
  const sheet=prepareImportSheet(book.Sheets[book.SheetNames[0]],1);
  assert.equal(sheet.rows[0].Caravana,'00012');
  assert.equal(importNumber(sheet.rows[0].PV,'argentina'),1250.5);
});
test('números: interpreta formato explícito sin modificar números nativos',()=>{
  assert.equal(importNumber('1.250,50','argentina'),1250.5);
  assert.equal(importNumber('1,250.50','decimal-dot'),1250.5);
  assert.equal(importNumber(1250.5,'argentina'),1250.5);
  assert.equal(importNumber('0','argentina'),0);
  assert.equal(importNumber('1.250','argentina'),1250);
  assert.throws(()=>importNumber('1,250.50','argentina'));
  assert.throws(()=>importNumber('1.25,30','argentina'));
  assert.throws(()=>importNumber('850 t','argentina'));
  assert.throws(()=>importNumber('','argentina'));
});
test('fechas solo se interpretan en un campo fecha; no se inventan seriales',()=>{
  assert.equal(importDate('01/02/2026'),'2026-02-01');
  assert.equal(importDate(new Date('2026-02-01T00:00:00Z')),'2026-02-01');
  assert.throws(()=>importDate('31/02/2026'));
  assert.throws(()=>importDate(46000));
  assert.equal(mappedValue({nombre:'01/02/2026'},'nombre','text','argentina'),'01/02/2026');
  assert.equal(mappedValue({},'peso','number','argentina'),'');
});
test('identificaciones con máscara de ceros conservan la representación visible',()=>{
  const sheet=XLSX.utils.aoa_to_sheet([['Caravana'],[123]]);
  sheet.A2.z='000000';
  assert.equal(prepareImportSheet(sheet,1).rows[0].Caravana,'000123');
});
test('no toma resultados guardados de fórmulas ni errores de Excel',()=>{
  const sheet=XLSX.utils.aoa_to_sheet([['Nombre','Peso'],['Vaca',123],['Toro',1]]);
  sheet.B2={t:'n',v:123,f:'100+23'};
  sheet.B3={t:'e',v:7};
  const result=prepareImportSheet(sheet,1);
  assert.equal(result.rows[0].Peso,'');
  assert.match(result.cellIssues[0].Peso,/Fórmula/);
  assert.match(result.cellIssues[1].Peso,/error/);
  assert.equal(sheet.B2.f,'100+23');
});
test('encabezados duplicados no colisionan ni se asignan silenciosamente',()=>{
  const prepared=prepareImportSheet(XLSX.utils.aoa_to_sheet([['Nombre','Nombre','RP'],['Vaca','Otra','001']]),1);
  assert.equal(new Set(prepared.headers).size,3);
  const suggested=suggestColumns(prepared.columns,fields);
  assert.ok(suggested.ambiguous.includes('nombre'));
  assert.ok(suggested.ambiguous.includes('caravana'));
  assert.equal(suggested.mapping.caravana,undefined);
});
test('sugerencias reconocen alias y dejan relaciones ambiguas sin elegir',()=>{
  const sheet=prepareImportSheet(XLSX.utils.aoa_to_sheet([['Animal','Caravana','Peso vivo'],['Vaca','001',500]]),1);
  assert.deepEqual(suggestColumns(sheet.columns,fields).mapping,{nombre:'Animal',caravana:'Caravana',peso:'Peso vivo'});
  const shared=[{id:'nombre',aliases:['identificacion']},{id:'caravana',aliases:['identificacion']}];
  assert.deepEqual(suggestColumns([{key:'Identificación',label:'Identificación',letter:'A'}],shared).mapping,{});
});
test('bloquea más de 500 registros sin ignorar las filas posteriores',()=>{
  const sheet=XLSX.utils.aoa_to_sheet([['Nombre'],...Array.from({length:501},(_,index)=>['Animal '+index])]);
  assert.throws(()=>prepareImportSheet(sheet,1),/500/);
  assert.throws(()=>prepareImportSheet(sheet,0),/encabezados/);
});
test('bloquea formatos binarios incorrectos y libros demasiado grandes antes de parsear',()=>{
  assert.throws(()=>validateImportContainer(new Uint8Array([1,2,3]).buffer,'rodeo.xlsx'));
  assert.throws(()=>validateImportContainer(new Uint8Array([0,1]).buffer,'rodeo.csv'));
  assert.throws(()=>validateImportContainer(new ArrayBuffer(11*1024*1024),'rodeo.xlsx'),/10 MB/);
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['A']]),'Datos');
  const bytes=bytesOf(book);const view=new DataView(bytes);
  for(let index=0;index<bytes.byteLength-46;index++)if(view.getUint32(index,true)===0x02014b50){view.setUint32(index+24,51*1024*1024,true);break;}
  assert.throws(()=>validateImportContainer(bytes,'rodeo.xlsx'),/50 MB/);
});
test('las dos pantallas piloto usan el lector común y confirmación de columnas',async()=>{
  for(const file of ['ganado/GanadoImportModal','maquinarias/MaquinariasImportModal']){
    const screen=await readFile(new URL('../src/pages/'+file+'.tsx',import.meta.url),'utf8');
    assert.ok(screen.includes('WorkbookImportInput'));
    assert.ok(screen.includes('suggestColumns'));
    assert.ok(screen.includes('sourceRows'));
    assert.ok(!screen.includes('XLSX.read'));
  }
});
