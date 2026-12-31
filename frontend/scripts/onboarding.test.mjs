import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const load=async path=>{
  const source=await readFile(new URL(path,import.meta.url),'utf8');
  return import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText).toString('base64'));
};
const {onboardingKey,readOnboarding,completeOnboarding,prepareOnboardingCampo,onboardingActivities}=await load('../src/lib/onboarding.ts');
const {dailyActions}=await load('../src/config/dailyActions.ts');
const values={nombre:' La Esperanza ',hectareas:'150',loteNombre:'',loteHa:'',actividades:[]};
test('se puede empezar con solo nombre y superficie, sin inventar lote o actividad',()=>{
  assert.deepEqual(prepareOnboardingCampo(values),{campo:{nombre:'La Esperanza',hectareas:150,actividades:[]}});
  assert.throws(()=>prepareOnboardingCampo({...values,hectareas:''}),/hectáreas/);
  assert.throws(()=>prepareOnboardingCampo({...values,hectareas:'NaN'}),/hectáreas/);
  assert.throws(()=>prepareOnboardingCampo({...values,nombre:' '}),/nombre/);
});
test('un lote parcial es opcional pero si se informa debe tener todos sus datos mínimos',()=>{
  const result=prepareOnboardingCampo({...values,loteNombre:' Norte ',loteHa:'25'});
  assert.deepEqual(result.lote,{nombre:'Norte',hectareas:25});
  for(const partial of [{loteNombre:'Norte',loteHa:''},{loteNombre:'',loteHa:'25'},{loteNombre:'Norte',loteHa:'151'}])assert.throws(()=>prepareOnboardingCampo({...values,...partial}),/lote/);
});
test('las actividades se guardan explícitamente sin duplicar selecciones ni crear registros relacionados',()=>{
  const result=prepareOnboardingCampo({...values,actividades:['GANADERIA','GANADERIA','AGRICOLA']});
  assert.deepEqual(result.campo.actividades,['GANADERIA','AGRICOLA']);
  assert.equal(onboardingActivities.length,6);
  assert.equal(result.animales,undefined);assert.equal(result.siembras,undefined);
});
test('la bienvenida se recuerda por usuario y establecimiento, no para todo el navegador',()=>{
  const memory=new Map();const storage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)};
  const key=onboardingKey(7,3);
  assert.equal(readOnboarding(storage,key),false);
  assert.equal(completeOnboarding(storage,key),true);
  assert.equal(readOnboarding(storage,key),true);
  assert.equal(readOnboarding(storage,onboardingKey(8,3)),false);
  assert.equal(readOnboarding(storage,onboardingKey(7,4)),false);
  for(const ids of [[undefined,3],[7,0],[7,NaN],[1.5,3]])assert.equal(onboardingKey(...ids),null);
});
test('un almacenamiento bloqueado no impide usar la página ni provoca un guardado falso',()=>{
  const blocked={getItem:()=>{throw new Error('Bloqueado');},setItem:()=>{throw new Error('Sin espacio');}};
  assert.equal(readOnboarding(blocked,onboardingKey(7,3)),false);
  assert.equal(completeOnboarding(blocked,onboardingKey(7,3)),false);
});
test('los accesos cotidianos respetan los módulos y no presentan acciones reservadas al owner',()=>{
  assert.deepEqual(dailyActions(0,true,[]),[]);
  assert.deepEqual(dailyActions(3,false,[]),[]);
  assert.deepEqual(dailyActions(3,false,['Finanzas']).map(item=>item.to),['/org/3/finanzas']);
  assert.ok(!dailyActions(3,false,['Campos','Tareas']).some(item=>['campos','tareas'].includes(item.section)));
  assert.ok(dailyActions(3,false,['Tareas']).some(item=>item.section==='miembros/trabajos'));
  assert.equal(new Set(dailyActions(3,true,[]).map(item=>item.to)).size,dailyActions(3,true,[]).length);
});
test('la bienvenida ofrece tres caminos, revisión explícita y una sola escritura atómica',async()=>{
  const wizard=await readFile(new URL('../src/components/layout/OnboardingWizard.tsx',import.meta.url),'utf8');
  for(const label of ['Comenzar desde cero','Ya tengo datos en Excel o CSV','Explorar sin cargar datos','Confirmar y guardar'])assert.ok(wizard.includes(label));
  assert.match(wizard,/pending.current/);assert.match(wizard,/Reintentar la misma confirmación/);
  assert.doesNotMatch(wizard,/camposApi.create\(|addLote\(|cultivosApi.create\(/);
  const api=await readFile(new URL('../src/api/onboarding.api.ts',import.meta.url),'utf8');
  assert.match(api,/\/campos\/inicio/);
  const layout=await readFile(new URL('../src/components/layout/Layout.tsx',import.meta.url),'utf8');
  assert.match(layout,/useOnboarding\(usuario\?\.id,Number\(orgId\)\)/);
  assert.match(layout,/Primeros pasos/);assert.match(layout,/<DailyActions/);
});
