import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const compile = source => ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const url = source => 'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const reader=compile(await readFile(new URL('../src/lib/flexibleImport.ts',import.meta.url),'utf8')).replace("'xlsx'",JSON.stringify(import.meta.resolve('xlsx')));
const domain=compile(await readFile(new URL('../src/lib/domainImport.ts',import.meta.url),'utf8')).replace("'./flexibleImport'",JSON.stringify(url(reader)));
const {domainSpecs,prepareDomainRow,domainRowKey,resolveImportChoice,choiceLabel}=await import(url(domain));
const context={choices:{campo:[{id:1,nombre:'El Ombú'}],lote:[{id:2,nombre:'Norte',parentId:1}],cultivo:[{id:3,nombre:'Maíz'}],siembra:[{id:4,nombre:'Siembra 2026',date:'2026-01-01',aliases:['Norte','Maíz'],parentName:'El Ombú'}],insumo:[{id:5,nombre:'Urea'}],galpon:[{id:6,nombre:'Postura'}],animal:[{id:7,nombre:'Vaca',aliases:['00001']}],destinoCultivo:[{id:8,nombre:'Tomates'}],cuadro:[{id:9,nombre:'Cuadro 1'}]}};
const samples={
  insumos:{nombre:'Urea',tipo:'fertilizante',unidad:'kg'},finanzas:{tipo:'egreso',concepto:'Gasoil',monto:'15000.50',fecha:'30/12/2026',categoria:'combustible'},
  tambo:{fecha:'2026-12-30',turno:'mañana',litros:'200',animal:'00001'},galpones:{nombre:'Galpón 2',tipo:'postura',capacidad:'500'},
  'registros-avicolas':{galpon:'Postura',fecha:'2026-12-30',avesPresentes:'100',huevos:'80'},siembras:{campo:'El Ombú',lote:'Norte',cultivo:'Maíz',fecha:'2026-12-01'},
  cosechas:{lote:'Norte',cultivo:'Maíz',fechaCosecha:'2026-12-30',kgHa:'5000',totalKg:'50000'},aplicaciones:{siembra:'Siembra 2026',insumo:'Urea',fecha:'2026-12-30',cantidad:'10',unidad:'kg'},
  cultivos:{campo:'El Ombú',nombre:'Huerta',especie:'Tomate',sistema:'huerta',fechaInicio:'2026-12-01'},cuadros:{campo:'El Ombú',nombre:'Cuadro 2',superficieHa:'10'},
  'cosechas-fruti':{destinoCultivo:'Tomates',fechaCosecha:'2026-12-30',kgPrimera:'100'},'cosechas-yerba':{cuadro:'Cuadro 1',fechaCosecha:'2026-12-30',kgHojaVerde:'1000'},
  tareas:{campo:'El Ombú',titulo:'Revisar alambrado',tipo:'mantenimiento',fechaProgramada:'2026-12-30'},
  mantenimientos:{tipo:'revision general',fecha:'2026-12-30',horasUso:'500',costo:'2000'},'gastos-maquinaria':{tipo:'combustible',fecha:'2026-12-30',descripcion:'Carga',monto:'2000'},
};
for(const [mode,row] of Object.entries(samples))test('contrato de datos para '+mode,()=>{
  const result=prepareDomainRow(mode,row,context);
  assert.ok(Object.keys(result).length);
  assert.equal(result.estado,undefined);
  assert.equal(result.usuarioId,undefined);
  assert.equal(result.organizacionId,undefined);
  assert.equal(typeof domainRowKey(mode,result),'string');
});
test('todos los módulos de la etapa tienen contrato y muestra',()=>assert.deepEqual(Object.keys(domainSpecs).sort(),Object.keys(samples).sort()));
test('caravana textual, relaciones y opcionales conservan su significado',()=>{
  assert.equal(prepareDomainRow('tambo',samples.tambo,context).animalId,7);
  assert.equal(prepareDomainRow('tambo',{...samples.tambo,animal:''},context).animalId,undefined);
  assert.equal(prepareDomainRow('finanzas',samples.finanzas,context).monto,15000.5);
  assert.equal(prepareDomainRow('siembras',samples.siembras,context).fechaSiembra,'2026-12-01');
  assert.equal(prepareDomainRow('cosechas',samples.cosechas,context).rendimientoKgHa,5000);
  assert.equal(prepareDomainRow('galpones',{nombre:'Galpón 3',tipo:'POSTURA'},context).capacidad,undefined);
});
test('no selecciona silenciosamente relaciones ambiguas ni IDs ajenos',()=>{
  const choices=[{id:1,nombre:'Norte'},{id:2,nombre:'Norte'}];
  assert.throws(()=>resolveImportChoice('Norte',choices,'Lote'),/más de una/);
  assert.equal(resolveImportChoice(choiceLabel(choices[1]),choices,'Lote').id,2);
  assert.throws(()=>resolveImportChoice('Norte · #99',choices,'Lote'),/no se encontró/);
});
test('un campo desambigua sus lotes sin inventar uno',()=>{
  const choices={...context.choices,lote:[...context.choices.lote,{id:10,nombre:'Norte',parentId:99}]};
  assert.equal(prepareDomainRow('siembras',samples.siembras,{choices}).loteId,2);
  assert.throws(()=>prepareDomainRow('siembras',{...samples.siembras,campo:''},{choices}),/más de una/);
});
test('fechas históricas se respetan y las inconsistentes se bloquean',()=>{
  assert.equal(prepareDomainRow('finanzas',{...samples.finanzas,fecha:'2015-06-01'},context).fecha,'2015-06-01');
  assert.throws(()=>prepareDomainRow('mantenimientos',{...samples.mantenimientos,proximoMantenimiento:'2025-01-01'},context),/anterior/);
  assert.throws(()=>prepareDomainRow('cosechas',{...samples.cosechas,fechaCosecha:'2025-01-01'},context),/anterior/);
  assert.throws(()=>prepareDomainRow('finanzas',{...samples.finanzas,fecha:'31/02/2026'},context),/inválida/);
});
test('valida datos obligatorios, enteros, importes y destinos de miembros',()=>{
  assert.throws(()=>prepareDomainRow('finanzas',samples.finanzas,{...context,member:true}),/campo asignado/);
  assert.throws(()=>prepareDomainRow('finanzas',{...samples.finanzas,monto:'0'},context),/inválido/);
  assert.throws(()=>prepareDomainRow('registros-avicolas',{...samples['registros-avicolas'],avesPresentes:'1.5'},context),/inválido/);
  assert.throws(()=>prepareDomainRow('insumos',{...samples.insumos,unidad:''},context),/Falta Unidad/);
});
test('las claves de duplicados usan el destino además de la fecha',()=>{
  const first=prepareDomainRow('tambo',samples.tambo,context);
  assert.notEqual(domainRowKey('tambo',first),domainRowKey('tambo',{...first,animalId:8}));
  assert.equal(domainRowKey('finanzas',{concepto:'Gasoil',monto:100}),domainRowKey('finanzas',{concepto:' gasoil ',monto:100}));
});
test('todas las entradas usan el asistente compartido y los históricos están conectados',async()=>{
  for(const path of ['insumos/InsumosImportModal','finanzas/FinanzasImportModal','tambo/TamboImportModal','avicola/AvicolaImportModal','siembras/SiembrasImportModal','siembras/CosechasImportModal','siembras/AplicacionesImportModal']){
    const source=await readFile(new URL('../src/pages/'+path+'.tsx',import.meta.url),'utf8');
    assert.match(source,/DomainImportModal/);assert.doesNotMatch(source,/XLSX.read|parseImportSheet/);
  }
  const modal=await readFile(new URL('../src/components/ui/DomainImportModal.tsx',import.meta.url),'utf8');
  assert.match(modal,/lastRequest.current/);assert.match(modal,/Reintentar confirmación original/);assert.match(modal,/ImportRowEditor/);
  const button=await readFile(new URL('../src/components/ui/ProductionImportButton.tsx',import.meta.url),'utf8');assert.match(button,/DomainImportModal/);
});
