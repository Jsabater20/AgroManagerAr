import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const compile = source => ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const url = source => 'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const reader=compile(await readFile(new URL('../src/lib/flexibleImport.ts',import.meta.url),'utf8')).replace("'xlsx'",JSON.stringify(import.meta.resolve('xlsx')));
const domain=compile(await readFile(new URL('../src/lib/domainImport.ts',import.meta.url),'utf8')).replace("'./flexibleImport'",JSON.stringify(url(reader)));
const {domainSpecs,domainImportLimit,domainImportWarnings,prepareDomainRow,domainRowKey,resolveImportChoice,choiceLabel,applyDomainDefaults,domainRelationProblems,sowingImportIssues,domainValueProblems,campaignPeriodProblems}=await import(url(domain));
const context={choices:{miembro:[{id:20,nombre:'Ana'}],recurso:[{id:1,nombre:'El Ombú',resourceType:'CAMPO'}],actividad:[{id:21,nombre:'Revisar'}],movimiento:[{id:22,nombre:'Gasoil'}],loteGanadero:[{id:13,nombre:'Rodeo'}],campo:[{id:1,nombre:'El Ombú'}],lote:[{id:2,nombre:'Norte',parentId:1}],cultivo:[{id:3,nombre:'Maíz'}],siembra:[{id:4,nombre:'Siembra 2026',date:'2026-01-01',aliases:['Norte','Maíz'],parentName:'El Ombú'}],insumo:[{id:5,nombre:'Urea'}],galpon:[{id:6,nombre:'Postura'}],animal:[{id:7,nombre:'Vaca',aliases:['00001']}],destinoCultivo:[{id:8,nombre:'Tomates'}],cuadro:[{id:9,nombre:'Cuadro 1'}]}};
const samples={
  lluvias:{campo:'El Ombú',lote:'Norte',fecha:'2025-02-01',milimetros:'12'},
  trabajos:{miembro:'Ana',titulo:'Revisar',recursoTipo:'CAMPO',recurso:'El Ombú',fechaInicio:'2025-02-01',estado:'PENDIENTE',prioridad:'MEDIA'},
  'costos-estimados':{recursoTipo:'CAMPO',recurso:'El Ombú',rubro:'COMBUSTIBLE',descripcion:'Gasoil',monto:'1000',fecha:'2025-02-01'},
  'costos-reales':{actividad:'Revisar',movimiento:'Gasoil',rubro:'COMBUSTIBLE',descripcion:'Gasoil',monto:'1000',fecha:'2025-02-01'},
  'lotes-ganaderos':{nombre:'Rodeo',sistema:'FEEDLOT',cantidadInicial:'30',fechaIngreso:'2025-01-01'},pesajes:{animal:'00001',fecha:'2025-02-01',peso:'300'},preneces:{animal:'00001',fechaInicio:'2025-01-01',fechaEstimadaParto:'2025-10-11',estado:'COMPLETADA'},'controles-ganaderos':{loteGanadero:'Rodeo',fecha:'2025-02-01',cantidadActual:'30',alimentoKg:'300',bajas:'0'},
  campos:{nombre:'La Esperanza',hectareas:'150'},lotes:{campo:'El Ombú',nombre:'Norte',hectareas:'75'},campanias:{nombre:'2025/26',fechaInicio:'2025-07-01',fechaFin:'2026-06-30'},'siembras-historicas':{campo:'El Ombú',lote:'Norte',cultivo:'Maíz',fecha:'2025-10-01',estado:'COSECHADA'},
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
  assert.equal(result.estado,mode==='siembras-historicas'?'COSECHADA':mode==='preneces'?'COMPLETADA':mode==='trabajos'?'PENDIENTE':undefined);
  assert.equal(result.usuarioId,undefined);
  assert.equal(result.organizacionId,undefined);
  assert.equal(typeof domainRowKey(mode,result),'string');
});
test('todos los módulos de la etapa tienen contrato y muestra',()=>assert.deepEqual(Object.keys(domainSpecs).sort(),Object.keys(samples).sort()));
test('al importar lotes desde un campo se completa solo una columna ausente, nunca se pisa la del archivo',()=>{
  const defaults={campo:'El Ombú'};
  const row={nombre:'Norte',hectareas:'25',campo:''};
  const assigned=applyDomainDefaults(row,{nombre:'Lote',hectareas:'Has'},defaults);
  assert.equal(prepareDomainRow('lotes',assigned,context).campoId,1);
  assert.equal(row.campo,'');
  assert.equal(applyDomainDefaults({...row,campo:'Otro campo'},{campo:'Campo'},defaults).campo,'Otro campo');
  assert.equal(applyDomainDefaults(row,{campo:'Campo'},defaults).campo,'');
});
test('los recursos del mismo nombre o ID se distinguen por tipo',()=>{
  const choices={...context.choices,recurso:[{id:1,nombre:'El Ombú',resourceType:'CAMPO'},{id:1,nombre:'El Ombú',resourceType:'MAQUINARIA'}]};
  assert.equal(prepareDomainRow('trabajos',samples.trabajos,{choices}).recursoTipo,'CAMPO');
  assert.equal(prepareDomainRow('trabajos',{...samples.trabajos,recursoTipo:'MAQUINARIA'},{choices}).recursoId,1);
  assert.notEqual(choiceLabel(choices.recurso[0]),choiceLabel(choices.recurso[1]));
  assert.throws(()=>prepareDomainRow('trabajos',{...samples.trabajos,recursoTipo:'LOTE'},{choices}),/no se encontró/);
});
test('lluvias y trabajos conservan mediciones y fechas explícitas',()=>{
  assert.throws(()=>prepareDomainRow('lluvias',{...samples.lluvias,milimetros:''},context),/Falta/);
  assert.equal(prepareDomainRow('lluvias',{...samples.lluvias,milimetros:'0'},context).milimetros,0);
  assert.throws(()=>prepareDomainRow('lluvias',{...samples.lluvias,fecha:'2099-01-01'},context),/futura/);
  assert.throws(()=>prepareDomainRow('trabajos',{...samples.trabajos,estado:'COMPLETADA'},context),/finalización/);
  assert.throws(()=>prepareDomainRow('trabajos',{...samples.trabajos,fechaRealFin:'2025-02-02'},context),/pendiente/);
  assert.equal(prepareDomainRow('trabajos',samples.trabajos,context).fechaEstimadaFin,undefined);
});
test('los costos no convierten monedas ni aceptan precisión monetaria inválida',()=>{
  assert.throws(()=>prepareDomainRow('costos-reales',{...samples['costos-reales'],monto:'1000.123'},context),/decimales/);
  assert.equal(prepareDomainRow('costos-reales',{...samples['costos-reales'],movimiento:''},context).movimientoId,undefined);
  assert.equal(prepareDomainRow('costos-estimados',samples['costos-estimados'],context).monto,1000);
});
test('los registros ganaderos validan fechas y no rellenan mediciones desconocidas',()=>{
  assert.throws(()=>prepareDomainRow('pesajes',{...samples.pesajes,fecha:'2099-01-01'},context),/futura/);
  assert.throws(()=>prepareDomainRow('preneces',{...samples.preneces,fechaEstimadaParto:'2024-01-01'},context),/anterior/);
  assert.throws(()=>prepareDomainRow('controles-ganaderos',{...samples['controles-ganaderos'],alimentoKg:''},context),/Falta/);
  assert.equal(prepareDomainRow('controles-ganaderos',{...samples['controles-ganaderos'],alimentoKg:'0',bajas:'0'},context).bajas,0);
});

test('los límites técnicos de galpones y otros destinos coinciden con el backend',async()=>{
  assert.equal(domainImportLimit('galpones'),100);
  for(const mode of Object.keys(domainSpecs).filter(mode=>mode!=='galpones'))assert.equal(domainImportLimit(mode),500);
  const dto=await readFile(new URL('../../backend/src/avicola/dto/avicola.dto.ts',import.meta.url),'utf8');
  assert.match(dto,/class ImportarGalponesAvicolasDto[\s\S]*?@ArrayMaxSize\(100\)/);
  const modal=await readFile(new URL('../src/components/ui/DomainImportModal.tsx',import.meta.url),'utf8');
  assert.match(modal,/const overLimit=included.length>rowLimit/);
  assert.match(modal,/if\(!retry&&\([^\n]*overLimit/);
  assert.match(modal,/disabled=\{[^\n]*overLimit/);
});

test('avisa los valores avícolas por defecto sin confundir cero con vacío ni modificar las filas',()=>{
  const rows=[{huevos:'',mortandad:'0',alimentoKg:' '},{huevos:'0',mortandad:'0',alimentoKg:'0'}];
  const before=structuredClone(rows);
  assert.match(domainImportWarnings('registros-avicolas',rows)[0],/En 1 fila/);
  assert.deepEqual(domainImportWarnings('registros-avicolas',[rows[1]]),[]);
  assert.deepEqual(domainImportWarnings('registros-avicolas',[]),[]);
  assert.deepEqual(domainImportWarnings('finanzas',rows),[]);
  assert.deepEqual(rows,before);
  const prepared=prepareDomainRow('registros-avicolas',{...samples['registros-avicolas'],huevos:'',mortandad:'0',alimentoKg:''},context);
  assert.equal(prepared.huevos,undefined);
  assert.equal(prepared.mortandad,0);
  assert.equal(prepared.alimentoKg,undefined);
});

test('las siembras actuales se distinguen de las históricas sin suponer un estado',()=>{
  assert.match(domainSpecs.siembras.note,/en curso/);
  assert.match(domainSpecs.siembras.note,/Siembras anteriores/);
  assert.equal(prepareDomainRow('siembras',samples.siembras,context).estado,undefined);
});
test('agrupa los cultivos ambiguos y campañas desconocidas una sola vez para todas sus filas',()=>{
  const choices={...context.choices,cultivo:[{id:3,nombre:'Soja'},{id:14,nombre:'soja'}],campania:[]};
  const rows=[{...samples.siembras,cultivo:'Soja',campania:'2025/2026'},{...samples.siembras,cultivo:'Soja',campania:'2025/2026'}];
  const problems=domainRelationProblems('siembras',rows,{choices});
  assert.equal(problems.length,2);
  assert.equal(problems.find(item=>item.field.id==='cultivo').ambiguous,true);
  assert.deepEqual(problems.find(item=>item.field.id==='campania').rows,[0,1]);
  assert.deepEqual(domainRelationProblems('siembras',rows,{choices},{0:true,1:true}),[]);
});
test('una campaña existente se reconoce aunque la planilla cambie el separador o abrevie el año',()=>{
  const choices={...context.choices,campania:[{id:8,nombre:'2025-2026',date:'2025-01-01',endDate:'2026-12-31'}]};
  for(const name of ['2025/2026','2025/26','2025-2026'])assert.equal(prepareDomainRow('siembras',{...samples.siembras,campania:name},{choices}).campaniaId,8);
});
test('no declara ambiguo un mismo ID repetido, pero exige elegir entre cultivos realmente distintos',()=>{
  assert.equal(resolveImportChoice('Soja',[{id:1,nombre:'Soja'},{id:1,nombre:'Soja'}],'Cultivo').id,1);
  assert.throws(()=>resolveImportChoice('Soja',[{id:1,nombre:'Soja'},{id:2,nombre:'Soja'}],'Cultivo'),/más de una/);
});
test('varias campañas de un lote requieren elegir históricos; no se crean dos siembras activas',()=>{
  const rows=[samples.siembras,{...samples.siembras,fecha:'2025-01-01'}];
  assert.equal(Object.keys(sowingImportIssues('siembras',rows,context)).length,2);
  assert.deepEqual(sowingImportIssues('siembras-historicas',rows,context),{});
  assert.deepEqual(sowingImportIssues('siembras',rows,context,{1:true}),{});
  assert.match(sowingImportIssues('siembras',[samples.siembras],{...context,activeSowingLotIds:[2]})[0],/ya tiene/);
  assert.throws(()=>prepareDomainRow('siembras-historicas',samples.siembras,context),/Estado/);
});
test('la migración agrícola respeta estados mezclados y distingue campañas por fecha',()=>{
  assert.equal(prepareDomainRow('siembras-historicas',{...samples['siembras-historicas'],estado:'Sembrada'},context).estado,'EN_CURSO');
  assert.throws(()=>prepareDomainRow('siembras-historicas',{...samples['siembras-historicas'],estado:''},context),/Falta/);
  const first=prepareDomainRow('siembras-historicas',samples['siembras-historicas'],context);
  const second=prepareDomainRow('siembras-historicas',{...samples['siembras-historicas'],fecha:'2024-10-01'},context);
  assert.notEqual(domainRowKey('siembras-historicas',first),domainRowKey('siembras-historicas',second));
  assert.throws(()=>prepareDomainRow('campanias',{...samples.campanias,fechaFin:'2020-01-01'},context),/anterior/);
});
test('las fechas de una campaña antigua se proponen ampliar, nunca se omite su validación',()=>{
  const choices={...context.choices,campania:[{id:18,nombre:'2025/26',date:'2026-01-01',endDate:'2026-05-01'}]};
  const rows=[{...samples['siembras-historicas'],campania:'2025/26'},{...samples['siembras-historicas'],campania:'2025/26',fecha:'2026-06-01'}];
  const result=campaignPeriodProblems('siembras-historicas',rows,{choices});
  assert.equal(result.length,1);assert.deepEqual(result[0].rows,[0,1]);
  assert.equal(result[0].fechaInicio,'2025-10-01');assert.equal(result[0].fechaFin,'2026-06-01');
  assert.throws(()=>prepareDomainRow('siembras-historicas',rows[0],{choices}),/fuera|dentro/);
});
test('se importan finanzas de años anteriores y se resuelven categorías faltantes sin inventarlas',()=>{
  const row={...samples.finanzas,tipo:'Gasto',categoria:'Insumos',fecha:'2010-05-14'};
  const result=prepareDomainRow('finanzas',row,context);
  assert.equal(result.tipo,'EGRESO');assert.equal(result.categoria,'INSUMO');assert.equal(result.fecha,'2010-05-14');
  assert.equal(domainValueProblems('finanzas',[{...row,categoria:''}])[0].field.id,'categoria');
  assert.throws(()=>prepareDomainRow('finanzas',{...row,categoria:''},context),/Falta/);
  const memberProblem=domainRelationProblems('finanzas',[row],{...context,member:true})[0];
  assert.equal(memberProblem.field.id,'campo');assert.equal(memberProblem.field.required,true);
});
test('las cosechas antiguas no consumen el cupo de una siembra activa del mismo lote',()=>{
  const base=samples['siembras-historicas'];
  assert.deepEqual(sowingImportIssues('siembras-historicas',[{...base,estado:'Cosechada'},{...base,estado:'Sembrada',fecha:'2026-10-01'}],context),{});
  assert.equal(Object.keys(sowingImportIssues('siembras-historicas',[{...base,estado:'Sembrada'},{...base,estado:'EN_CURSO'}],context)).length,2);
});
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
