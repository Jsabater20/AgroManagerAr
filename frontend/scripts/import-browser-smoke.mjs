import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { access, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('..',import.meta.url));
const chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
await access(chrome);
await access(resolve(root,'dist/index.html'));
const scratch=await mkdtemp(join(tmpdir(),'agromanager-stage8-'));
const origin='http://127.0.0.1:5176';
const preview=spawn(process.execPath,[resolve(root,'node_modules/vite/bin/vite.js'),'preview','--host','127.0.0.1','--port','5176','--strictPort'],{cwd:root,windowsHide:true,stdio:'ignore'});
const browser=spawn(chrome,['--headless=new','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+join(scratch,'profile'),'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-extensions','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
let browserLog='';
browser.stderr.on('data',data=>{browserLog=(browserLog+data).slice(-2000);});
let socket;
let debug=async()=>'';
const requests=[];
const exceptions=[];
const fields=[];
const receipts=new Map();
const campaigns=[];
const sowings=[];
const crops=[{id:31,nombre:'Soja'},{id:32,nombre:'soja'}];
let profile={id:7,nombre:'Productor de prueba',apellido:'Local',email:'stage8@example.invalid',rolGlobal:'USER',usuarioOrganizacionId:3,organizaciones:[{id:3,nombre:'Establecimiento local',propietarioId:7,plan:'PRO'}]};
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitFor(action,label){
  const until=Date.now()+30000;
  while(Date.now()<until){try{const value=await action();if(value)return value;}catch{}await delay(100);}
  throw new Error('Tiempo agotado: '+label);
}
try{
  await waitFor(async()=>{const response=await fetch(origin);return response.ok;},'servidor local');
  const port=await waitFor(async()=>(await readFile(join(scratch,'profile','DevToolsActivePort'),'utf8')).split('\n')[0],'Chrome local');
  const pages=await waitFor(async()=>(await fetch('http://127.0.0.1:'+port.trim()+'/json/list',{signal:AbortSignal.timeout(1500)})).json(),'depuración local');
  socket=new WebSocket(pages.find(page=>page.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
  let sequence=0;
  const pending=new Map();
  function command(method,params={}){
    const id=++sequence;
    return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(new Error('CDP: '+method));},30000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));});
  }
  socket.addEventListener('message',event=>{
    const message=JSON.parse(event.data);
    if(message.id){const call=pending.get(message.id);if(!call)return;clearTimeout(call.timer);pending.delete(message.id);message.error?call.reject(new Error(JSON.stringify(message.error))):call.resolve(message.result);return;}
    if(message.method==='Runtime.exceptionThrown')exceptions.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
    if(message.method==='Page.javascriptDialogOpening')void command('Page.handleJavaScriptDialog',{accept:true});
    if(message.method==='Fetch.requestPaused')void intercept(message.params).catch(error=>{if(!error.message.includes('Invalid InterceptionId'))exceptions.push(error.message);});
  });
  async function intercept({requestId,request}){
    const url=new URL(request.url);
    if(url.origin===origin)return command('Fetch.continueRequest',{requestId});
    const backend=url.hostname==='api.agromanagerar.com'||url.hostname.endsWith('.up.railway.app')||['localhost','127.0.0.1'].includes(url.hostname);
    if(!backend||!url.pathname.startsWith('/api/'))return command('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});
    const path=url.pathname.slice(4);
    if(request.method==='OPTIONS')return command('Fetch.fulfillRequest',{requestId,responseCode:204,responseHeaders:[{name:'Access-Control-Allow-Origin',value:origin},{name:'Access-Control-Allow-Credentials',value:'true'},{name:'Access-Control-Allow-Headers',value:'authorization,content-type,x-requested-with'},{name:'Access-Control-Allow-Methods',value:'GET,POST,PATCH,DELETE,OPTIONS'}]});
    const body=request.postData?JSON.parse(request.postData):null;
    requests.push({method:request.method,path,body});
    let result=[];
    let status=200;
    if(path==='/users/profile')result=profile;
    else if(path==='/campos')result=fields;
    else if(path==='/cultivos')result=crops;
    else if(path==='/siembras')result=sowings;
    else if(path==='/campanias'){
      if(request.method==='POST'){result={id:41,...body,fechaFin:null};campaigns.push(result);}else result=campaigns.map(item=>({...item,siembras:sowings.filter(row=>row.campaniaId===item.id)}));
    }
    else if(path==='/campanias/41/ampliar-periodo'&&request.method==='POST'){Object.assign(campaigns[0],body);result=campaigns[0];}
    else if(path==='/finanzas/importar')result={importados:body.movimientos.length};
    else if(path==='/finanzas/resumen')result={totalIngresos:0,totalEgresos:0,saldo:0,porCategoriaIngreso:{},porCategoriaEgreso:{}};
    else if(path==='/importaciones/agricultura/siembras-historicas'){
      sowings.push(...body.siembras.map((row,index)=>({...row,id:300+index,lote:{id:row.loteId,nombre:'Norte',campo:{id:1,nombre:'Campo prueba',organizacionId:3}},tipoCultivo:{id:row.tipoCultivoId,nombre:'Soja'},campania:{id:row.campaniaId,nombre:'2025/2026'},cosechas:[],aplicaciones:[]})));
      result={importados:body.siembras.length};
    }
    else if(path==='/organizaciones/3/miembros/actual')result={id:17,activo:true,modulos:[{moduloNombre:'Finanzas',activo:true}],campos:[]};
    else if(path==='/organizaciones/3/equipo/responsables')result={miembrosModulo:[],porCampo:{},porRecurso:{}};
    else if(path==='/importaciones/historial')result={items:[],total:0,page:1,pages:1,esOwner:profile.id===7};
    else if(path==='/importaciones/cupo')result={permitido:true,tecnico:500,pro:true,cupos:[{actuales:fields.length,limite:null,disponibles:null,solicitados:body?.cantidad??0}],aviso:'Validación local simulada'};
    else if(path==='/campos/inicio'){
      result={id:1,nombre:body.campo.nombre,conLote:Boolean(body.lote)};
      if(!fields.length)fields.push({...body.campo,id:1,lotes:body.lote?[{...body.lote,id:1}]:[]});
    }else if(path==='/importaciones/agricultura/campos'){
      const previous=receipts.get(body.idempotencyKey);
      result=previous||{importados:body.campos.length};
      if(!previous){fields.push(...body.campos.map((item,index)=>({...item,id:fields.length+index+1,lotes:[]})));receipts.set(body.idempotencyKey,result);status=500;result={message:'Respuesta interrumpida luego de confirmar (simulación local)'};}
    }
    return command('Fetch.fulfillRequest',{requestId,responseCode:status,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:origin},{name:'Access-Control-Allow-Credentials',value:'true'},{name:'Access-Control-Allow-Headers',value:'authorization,content-type,x-requested-with'},{name:'Access-Control-Allow-Methods',value:'GET,POST,PATCH,DELETE,OPTIONS'}],body:Buffer.from(JSON.stringify(result)).toString('base64')});
  }
  await command('Runtime.enable');await command('Page.enable');await command('Fetch.enable',{patterns:[{urlPattern:'*'}]});
  async function evaluate(expression){const result=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw new Error(result.exceptionDetails.text);return result.result.value;}
  debug=()=>evaluate('JSON.stringify({text:document.body.innerText.slice(-4500),alerts:[...document.querySelectorAll("[role=alert]")].map(item=>item.innerText)})');
  const visible=text=>evaluate('document.body.innerText.includes('+JSON.stringify(text)+')');
  async function click(text){await waitFor(()=>evaluate('(()=>{const item=[...document.querySelectorAll("button,summary,a")].find(item=>item.innerText.trim()==='+JSON.stringify(text)+');if(!item||item.disabled)return false;item.click();return true;})()'),'control '+text);}
  async function input(label,value){await evaluate('(()=>{const label=[...document.querySelectorAll("label")].find(item=>item.textContent.trim().startsWith('+JSON.stringify(label)+'));const item=label?.querySelector("input,select");if(!item)throw Error("Control ausente");Object.getOwnPropertyDescriptor(item.tagName==="SELECT"?HTMLSelectElement.prototype:HTMLInputElement.prototype,"value").set.call(item,'+JSON.stringify(value)+');item.dispatchEvent(new Event("input",{bubbles:true}));item.dispatchEvent(new Event("change",{bubbles:true}));})()');}
  let script;
  async function identity(){
    if(script)await command('Page.removeScriptToEvaluateOnNewDocument',{identifier:script});
    const result=await command('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem("agromanager-auth",'+JSON.stringify(JSON.stringify({state:{token:'local-stage8-only',usuario:profile},version:0}))+');localStorage.setItem("agromanager_theme","light");'});
    script=result.identifier;
    await command('Page.navigate',{url:origin+'/org/3/importaciones'});
  }
  await identity();
  await waitFor(()=>visible('¿Cómo querés empezar?'),'bienvenida');
  for(const label of ['Comenzar desde cero','Ya tengo datos en Excel o CSV','Explorar sin cargar datos'])assert.equal(await visible(label),true);
  await evaluate('[...document.querySelectorAll("button")].find(item=>item.innerText.includes("Comenzar desde cero")).click()');
  await waitFor(()=>visible('Solo lo indispensable'),'datos mínimos');
  await input('Nombre del campo','La Esperanza');await input('Superficie total','150');
  await click('Agregar un primer lote (opcional)');await input('Nombre del lote','Norte');await input('Superficie del lote','25');
  await click('Revisar datos');assert.equal(requests.filter(item=>item.path==='/campos/inicio').length,0);
  await click('Confirmar y guardar');await waitFor(()=>visible('Tu campo ya está guardado'),'campo confirmado');
  assert.equal(fields.length,1);assert.equal(fields[0].lotes[0].hectareas,25);
  await click('Importar mis planillas');await waitFor(()=>visible('Subí tus archivos'),'centro');
  await command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);
  await command('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  const csv=join(scratch,'Campos.csv');await writeFile(csv,'nombre;hectareas\nCampo Sur;150\nSin superficie;\n','utf8');
  const document=await command('DOM.getDocument');const fileInput=await command('DOM.querySelector',{nodeId:document.root.nodeId,selector:'input[type=file][multiple]'});
  await command('DOM.setFileInputFiles',{nodeId:fileInput.nodeId,files:[csv]});
  await waitFor(()=>visible('2 registros detectados'),'archivo local');
  await input('¿Qué contiene esta hoja?','campos');await click('Revisar esta hoja');await waitFor(()=>visible('Preparar la revisión'),'preparación');
  await click('Continuar con columnas y relaciones');await click('Ver registros (2)');await waitFor(()=>visible('Vista previa de los registros'),'revisión');
  await click('Incluir solo filas válidas');
  await click('Confirmar 1 registros');await waitFor(()=>visible('Reintentar confirmación original'),'respuesta incierta');
  await click('Reintentar confirmación original');await waitFor(()=>visible('Se importaron 1 registros.'),'confirmación recuperada');
  const writes=requests.filter(item=>item.path==='/importaciones/agricultura/campos'&&item.method==='POST');
  assert.equal(writes.length,2);assert.equal(writes[0].body.idempotencyKey,writes[1].body.idempotencyKey);assert.deepEqual(writes[0].body.campos,[{nombre:'Campo Sur',hectareas:150}]);assert.equal(fields.length,2);
  await click('Guardar avance y volver');await waitFor(()=>evaluate('!document.querySelector("[role=dialog]")'),'guardar borrador');
  await command('Page.navigate',{url:origin+'/org/3/importaciones'});await waitFor(()=>evaluate('[...document.querySelectorAll("button")].some(item=>item.innerText.startsWith("Retomar borrador"))'),'borrador persistente');
  await evaluate('[...document.querySelectorAll("button")].find(item=>item.innerText.startsWith("Retomar borrador")).click()');await waitFor(()=>visible('Se importaron 1; 1 quedaron fuera'),'resumen recuperado');
  await evaluate('[...document.querySelectorAll("button")].find(item=>item.ariaLabel==="Activar modo oscuro").click()');await waitFor(()=>evaluate('document.documentElement.classList.contains("dark")'),'modo oscuro');
  const darkBackground=await evaluate('getComputedStyle(document.getElementById("workspace-title").closest("section")).backgroundColor');
  await command('Page.captureScreenshot',{format:'png'}).then(result=>writeFile(join(scratch,'oscuro.png'),Buffer.from(result.data,'base64')));
  await evaluate('[...document.querySelectorAll("button")].find(item=>item.ariaLabel==="Activar modo claro").click()');await waitFor(()=>evaluate('!document.documentElement.classList.contains("dark")'),'modo claro');
  assert.notEqual(await evaluate('getComputedStyle(document.getElementById("workspace-title").closest("section")).backgroundColor'),darkBackground);
  await command('Page.captureScreenshot',{format:'png'}).then(result=>writeFile(join(scratch,'claro.png'),Buffer.from(result.data,'base64')));
  await command('Page.navigate',{url:origin+'/org/3/campos'});
  await waitFor(()=>visible('¿Ya tenés campos o lotes en una planilla?'),'accesos directos de campos');
  await click('Importar campos');
  await waitFor(()=>evaluate('Boolean(document.querySelector("[role=dialog] input[type=file]"))'),'archivo de campos');
  const fieldCsv=join(scratch,'Otros campos.csv');await writeFile(fieldCsv,'Nombre del campo;Has\nCampo Este;100\n','utf8');
  const fieldDocument=await command('DOM.getDocument');const fieldInput=await command('DOM.querySelector',{nodeId:fieldDocument.root.nodeId,selector:'[role=dialog] input[type=file]'});
  await command('DOM.setFileInputFiles',{nodeId:fieldInput.nodeId,files:[fieldCsv]});
  await click('Usar esta hoja y revisar columnas');
  await waitFor(()=>evaluate('[...document.querySelectorAll("input")].some(item=>item.ariaLabel==="Nombre fila 2"&&item.value==="Campo Este")'),'encabezados de campos');
  await click('Cerrar');await click('Importar lotes');
  await waitFor(()=>visible('Importar lotes agrícolas'),'acceso directo de lotes');await click('Cerrar');
  campaigns.push({id:41,nombre:'2025/2026',fechaInicio:'2026-07-01',fechaFin:'2026-12-31'});
  await command('Page.navigate',{url:origin+'/org/3/siembras'});
  await waitFor(()=>visible('Registros de siembra y estado de cultivos'),'pantalla de siembras');
  assert.equal(await visible('Registrar información o importar planillas'),false);
  await click('Ayuda');await waitFor(()=>visible('Guía de Siembras y cosechas'),'ayuda a demanda');await click('Cerrar ayuda');
  await click('Importar Excel o CSV');await waitFor(()=>visible('¿Qué querés importar?'),'importación en la sección');await click('Subir planilla de siembras');

  const sowingCsv=join(scratch,'Siembras mixtas.csv');await writeFile(sowingCsv,'Lote;Cultivo;Fecha de siembra;Campaña;Estado\nNorte;Soja;2025-11-12;2025/2026;Cosechada\nNorte;Soja;2026-01-03;2025/2026;Sembrada\n','utf8');
  await waitFor(()=>evaluate('Boolean(document.querySelector("[role=dialog] input[type=file]"))'),'selector local de siembras');
  const sowingDocument=await command('DOM.getDocument');const sowingInput=await command('DOM.querySelector',{nodeId:sowingDocument.root.nodeId,selector:'[role=dialog] input[type=file]'});
  await command('DOM.setFileInputFiles',{nodeId:sowingInput.nodeId,files:[sowingCsv]});await click('Usar esta hoja y revisar columnas');
  await waitFor(()=>visible('Ampliar fechas para incluirlas'),'fechas de campaña fuera de período');
  await evaluate('(()=>{const item=[...document.querySelectorAll("select")].find(item=>item.ariaLabel==="Resolver Cultivo Soja");Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(item,"Soja · #31");item.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await click('Ampliar fechas para incluirlas');
  await waitFor(()=>visible('2 listos'),'siembras resueltas');
  assert.equal(await evaluate('[...document.querySelectorAll("details")].some(item=>item.querySelector("summary")?.innerText==="Ver registros (2)"&&item.open)'),false);
  await command('Page.captureScreenshot',{format:'png'}).then(result=>writeFile(join(scratch,'siembras-resueltas.png'),Buffer.from(result.data,'base64')));
  await click('Confirmar 2 registros');
  await waitFor(()=>visible('Se importaron 2 registros.'),'importación mixta confirmada');
  const sowingWrite=requests.find(item=>item.path==='/importaciones/agricultura/siembras-historicas');
  assert.equal(sowingWrite.body.siembras.length,2);assert.deepEqual(sowingWrite.body.siembras.map(item=>item.estado),['COSECHADA','EN_CURSO']);assert.ok(sowingWrite.body.siembras.every(item=>item.tipoCultivoId===31&&item.campaniaId===41));
  assert.equal(campaigns[0].fechaInicio.slice(0,10),'2025-11-12');
  await click('Listo');await waitFor(()=>visible('Cosechada'),'siembras importadas visibles sin recargar');assert.equal(await visible('No hay siembras que coincidan con los filtros.'),false);
  await command('Page.navigate',{url:origin+'/org/3/campanias'});await waitFor(()=>visible('Ver siembras'),'acceso desde campaña');await click('Ver siembras');await waitFor(()=>visible('Ver todas las siembras'),'filtro de campaña explícito');await click('Ver todas las siembras');
  await command('Page.captureScreenshot',{format:'png'}).then(result=>writeFile(join(scratch,'siembras-visibles.png'),Buffer.from(result.data,'base64')));
  await command('Page.navigate',{url:origin+'/org/3/finanzas'});await waitFor(()=>visible('Registrar movimiento'),'pantalla de finanzas');await click('Importar Excel o CSV');await click('Subir planilla de ingresos y gastos');
  const financeCsv=join(scratch,'Finanzas anteriores.csv');await writeFile(financeCsv,'Tipo;Concepto;Monto;Fecha;Categoría\nGasto;Semillas antiguas;1200;2010-05-14;Insumos\nIngreso;Venta de campaña;5000;2018-06-01;Cosecha\n','utf8');
  await waitFor(()=>evaluate('Boolean(document.querySelector("[role=dialog] input[type=file]"))'),'selector local de finanzas');
  const financeDocument=await command('DOM.getDocument');const financeInput=await command('DOM.querySelector',{nodeId:financeDocument.root.nodeId,selector:'[role=dialog] input[type=file]'});
  await command('DOM.setFileInputFiles',{nodeId:financeInput.nodeId,files:[financeCsv]});await click('Usar esta hoja y revisar columnas');await waitFor(()=>visible('2 listos'),'finanzas antiguas reconocidas');
  await click('Confirmar 2 registros');await waitFor(()=>visible('Se importaron 2 registros.'),'finanzas anteriores confirmadas');
  const financeWrite=requests.find(item=>item.path==='/finanzas/importar');assert.equal(financeWrite.body.movimientos.length,2);assert.deepEqual(financeWrite.body.movimientos.map(item=>item.fecha),['2010-05-14','2018-06-01']);
  profile={...profile,id:8,email:'member@example.invalid',organizaciones:[{id:3,nombre:'Establecimiento local',propietarioId:7,plan:'FREE'}]};
  await identity();await waitFor(()=>visible('Traé tus planillas'),'miembro');
  assert.equal(await visible('¿Cómo querés empezar?'),false);
  assert.deepEqual(await evaluate('[...document.querySelector("#import-kind").options].map(item=>item.value).filter(Boolean)'),['finanzas']);
  assert.equal(requests.filter(item=>item.path==='/campos/inicio'&&item.method==='POST').length,1);
  assert.deepEqual(exceptions,[]);
  console.log('Navegador OK: bienvenida, CSV parcial, reintento idempotente, IndexedDB, claro/oscuro, permisos, siembras mixtas, ampliación explícita de campaña y finanzas antiguas.');
  console.log('API completamente simulada; no se contactó producción. Evidencia temporal: '+scratch);
}catch(error){
  console.error(await debug().catch(()=>''));
  if(browserLog)console.error(browserLog);
  throw error;
}finally{
  socket?.close();browser.kill();preview.kill();
}
