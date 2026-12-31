import { importDate } from './flexibleImport';
import type { ImportField } from './flexibleImport';

export type DomainImportMode = 'lluvias'|'trabajos'|'costos-estimados'|'costos-reales'|'lotes-ganaderos'|'pesajes'|'preneces'|'controles-ganaderos'|'campos'|'lotes'|'campanias'|'siembras-historicas'|'insumos'|'finanzas'|'tambo'|'galpones'|'registros-avicolas'|'siembras'|'cosechas'|'aplicaciones'|'cultivos'|'cuadros'|'cosechas-fruti'|'cosechas-yerba'|'tareas'|'mantenimientos'|'gastos-maquinaria';
export interface DomainColumn extends ImportField {
  label: string;
  kind?: 'number'|'integer'|'date';
  required?: boolean;
  values?: string[];
  min?: number;
  max?: number;
  target?: string;
  relation?: boolean;
}
export interface ImportChoice { id: number; nombre: string; aliases?: string[]; parentId?: number; parentName?: string; date?: string; endDate?: string|null; unit?: string; resourceType?:string; detail?:string }
export interface DomainContext { choices?: Record<string,ImportChoice[]>; existingNames?: string[]; member?: boolean; activeSowingLotIds?:number[] }
const column = (id:string,label:string,options:Partial<DomainColumn>={}):DomainColumn => ({id,label,aliases:[label],...options});
const date = (id:string,label:string,required=true) => column(id,label,{kind:'date',required});
const numeric = (id:string,label:string,required=false,integer=false,min=0) => column(id,label,{kind:integer?'integer':'number',required,min});
const relation = (id:string,label:string,target:string,required=true) => column(id,label,{relation:true,target,required});
const note = column('observaciones','Observaciones',{aliases:['observaciones','notas','comentarios']});
const type = (values:string[]) => column('tipo','Tipo',{required:true,values});
const name = column('nombre','Nombre',{required:true});
const field = (required=true) => relation('campo','Campo','campoId',required);
const categories = ['COSECHA','VENTA_ANIMAL','INSUMO','SERVICIO','MANTENIMIENTO','VETERINARIA','COMBUSTIBLE','MANO_DE_OBRA','OTRO'];
const productiveResources=['CAMPO','LOTE','SIEMBRA','CAMPANIA','MAQUINARIA'];
const costFields=[column('rubro','Rubro',{required:true,values:['INSUMO','MAQUINARIA','MANO_DE_OBRA','CONTRATISTA','SERVICIO','COMBUSTIBLE','MANTENIMIENTO','OTRO']}),column('descripcion','Descripción',{required:true}),numeric('monto','Monto ARS',true,false,0.01),date('fecha','Fecha'),numeric('cantidad','Cantidad',false,false,0.0001),column('unidad','Unidad'),numeric('costoUnitario','Costo unitario',false,false,0.01),numeric('superficieHa','Superficie ha',false,false,0.01)];
export const domainSpecs:Record<DomainImportMode,{title:string;fields:DomainColumn[];note:string;queryKeys:string[];maxRows?:number}> = {
  lluvias:{title:'lluvias medidas',fields:[field(),relation('lote','Lote agrícola','loteId',false),date('fecha','Fecha'),{...numeric('milimetros','Milímetros',true),max:2000},note],note:'Solo mediciones reales de campo, no pronósticos ni estimaciones de ciudad. Un registro por campo/lote y día. Cero significa medición sin lluvia, no dato desconocido.',queryKeys:['clima','precipitaciones','clima-precipitaciones','clima-resumen']},
  trabajos:{title:'trabajos del equipo',fields:[relation('miembro','Miembro responsable','usuarioOrganizacionId'),column('titulo','Título',{required:true}),column('descripcion','Descripción'),column('recursoTipo','Tipo de recurso',{required:true,values:productiveResources}),relation('recurso','Recurso de destino','recursoId'),date('fechaInicio','Fecha de inicio'),date('fechaEstimadaFin','Fecha estimada de finalización',false),column('estado','Estado',{required:true,values:['PENDIENTE','COMPLETADA']}),date('fechaRealFin','Fecha real de finalización',false),column('prioridad','Prioridad',{required:true,values:['BAJA','MEDIA','ALTA','URGENTE']}),column('observacionInicial','Observación inicial')],note:'Solo miembros existentes y activos. COMPLETADA exige finalización real; PENDIENTE respeta el cupo activo. Se habilita Tareas al responsable, como en la carga manual. No envía notificaciones masivas.',queryKeys:['actividades','miembros','miembro-actual']},
  'costos-estimados':{title:'costos estimados',fields:[column('recursoTipo','Tipo de recurso',{required:true,values:productiveResources}),relation('recurso','Recurso de destino','recursoId'),...costFields],note:'Requiere Pro efectivo, igual que la carga manual. Solo importes en ARS, sin conversión de moneda. Crea presupuestos, no egresos reales.',queryKeys:['costos-productivos','costos-estimados','rentabilidad']},
  'costos-reales':{title:'costos reales de trabajos',fields:[relation('actividad','Trabajo completado','actividadId'),relation('movimiento','Movimiento existente','movimientoId',false),...costFields],note:'Requiere Pro y un trabajo completado. ARS, sin conversión. Si elegís un egreso existente, se vincula al trabajo, recibe su destino si no tenía uno y pasa a gestionarse como costo productivo; no se duplica. Sin selección se crea un egreso nuevo, salvo coincidencias que debas revisar. No importa dos veces el mismo gasto en Finanzas.',queryKeys:['costos-productivos','finanzas','finanzas-resumen','rentabilidad']},
  'lotes-ganaderos':{title:'lotes ganaderos',fields:[name,column('sistema','Sistema',{required:true,values:['CRIA_PROPIA','INVERNADA_COMPRADA','FEEDLOT']}),numeric('cantidadInicial','Cantidad inicial',true,true,1),date('fechaIngreso','Fecha de ingreso'),numeric('pesoPromedioIngresoKg','Peso promedio de ingreso kg'),numeric('costoCompraTotal','Costo de compra total'),column('ubicacion','Ubicación'),note],note:'Crea grupos activos, no campos ni animales individuales. No genera compras ni movimientos financieros.',queryKeys:['ganado-lotes']},
  pesajes:{title:'pesajes históricos',fields:[relation('animal','Animal / caravana','animalId'),date('fecha','Fecha'),numeric('peso','Peso kg',true),note],note:'Primero los animales. Un pesaje por animal y día. Se incorpora al historial sin reemplazar el peso actual del animal.',queryKeys:['ganado','ganado-pesos']},
  preneces:{title:'preñeces',fields:[relation('animal','Animal / caravana','animalId'),date('fechaInicio','Fecha de inicio'),date('fechaEstimadaParto','Fecha estimada de parto'),column('estado','Estado',{required:true,values:['EN_CURSO','COMPLETADA','PERDIDA']}),note],note:'Solo hembras de especies compatibles. Indicá la fecha estimada real del registro; no se calcula ni se crea una cría automáticamente.',queryKeys:['ganado']},
  'controles-ganaderos':{title:'controles ganaderos históricos',fields:[relation('loteGanadero','Lote ganadero','loteGanaderoId'),date('fecha','Fecha'),numeric('cantidadActual','Cantidad observada',true,true),numeric('pesoPromedioKg','Peso promedio kg'),numeric('alimentoKg','Alimento kg',true),numeric('bajas','Bajas',true,true),note],note:'Agrega controles históricos sin cambiar cantidad ni peso actuales del lote. Alimento y bajas requieren valores explícitos; cero no significa desconocido.',queryKeys:['ganado-lotes']},
  campos:{title:'campos',fields:[{...name,aliases:[...name.aliases,'campo','nombre del campo','nombre campo','establecimiento','nombre del establecimiento']},numeric('hectareas','Hectáreas',true,false,0.1),column('ubicacion','Ubicación'),column('provincia','Provincia'),column('localidad','Localidad'),column('propietario','Propietario')],note:'Solo el owner. Se crean campos nuevos sin inventar lotes ni ubicación. Nombres existentes se reutilizan como destinos, no se vuelven a importar. Se respetan los límites actuales.',queryKeys:['campos','campos-importacion']},
  lotes:{title:'lotes agrícolas',fields:[field(),{...name,aliases:[...name.aliases,'lote','nombre del lote','nombre lote','potrero','parcela']},numeric('hectareas','Hectáreas',true,false,0.1)],note:'Primero los campos. Los lotes se identifican por nombre dentro de su campo. No son lotes ganaderos. Se mantienen los límites actuales por organización.',queryKeys:['campos','campos-importacion','siembras']},
  campanias:{title:'campañas',fields:[name,date('fechaInicio','Fecha de inicio'),date('fechaFin','Fecha de finalización',false),column('descripcion','Descripción')],note:'Solo el owner. Revisá nombre y período de cada campaña. No se crean siembras ni movimientos económicos al importar campañas.',queryKeys:['campanias']},
  'siembras-historicas':{title:'siembras',fields:[field(false),relation('lote','Lote','loteId'),relation('cultivo','Cultivo','tipoCultivoId'),date('fecha','Fecha de siembra'),column('estado','Estado',{required:true,values:['EN_CURSO','COSECHADA','PERDIDA']}),relation('campania','Campaña','campaniaId',false),numeric('densidad','Densidad'),note],note:'Acepta siembras actuales y campañas anteriores juntas. Se conserva el estado informado y solo se permite una en curso por lote. No crea cosechas ni movimientos financieros.',queryKeys:['siembras','campanias']},
  insumos:{title:'insumos',fields:[name,type(['FERTILIZANTE','HERBICIDA','FUNGICIDA','INSECTICIDA','SEMILLA','OTRO']),column('unidad','Unidad',{required:true}),column('descripcion','Descripción')],note:'Importá el catálogo antes de las aplicaciones. No modifica stock ni gastos.',queryKeys:['insumos']},
  finanzas:{title:'ingresos y gastos',fields:[type(['INGRESO','EGRESO']),column('concepto','Concepto',{required:true,aliases:['concepto','descripcion','detalle']}),numeric('monto','Monto',true,false,0.01),date('fecha','Fecha'),column('categoria','Categoría',{required:true,values:categories}),field(false),note],note:'Los movimientos históricos no crean compras, animales ni costos productivos. Los miembros deben indicar un campo asignado.',queryKeys:['finanzas','finanzas-resumen']},
  tambo:{title:'ordeñes',fields:[date('fecha','Fecha'),column('turno','Turno',{required:true,values:['MANANA','TARDE','UNICO']}),numeric('litros','Litros',true,false,0.01),relation('animal','Vaca / caravana','animalId',false),note],note:'Importá los animales primero si querés asociarlos. Dejar la vaca vacía registra el tanque general; no se inventan animales.',queryKeys:['tambo','tambo-resumen']},
  galpones:{title:'galpones avícolas',fields:[name,type(['POSTURA','ENGORDE','RECRIA','OTRO']),numeric('capacidad','Capacidad',false,true,1),note],note:'Primero los galpones y después sus registros diarios. No se crean registros de producción al importar un galpón. Hasta 100 galpones por confirmación, respetando tu plan.',queryKeys:['avicola','avicola-resumen'],maxRows:100},
  'registros-avicolas':{title:'registros diarios avícolas',fields:[relation('galpon','Galpón','galponId'),date('fecha','Fecha'),numeric('avesPresentes','Aves presentes',true,true),numeric('huevos','Huevos',false,true),numeric('mortandad','Mortandad',false,true),numeric('alimentoKg','Alimento kg'),numeric('pesoPromedioGr','Peso promedio gr'),note],note:'Un registro por galpón activo y fecha. Creá o importá los galpones antes de cargar la producción.',queryKeys:['avicola','avicola-resumen']},
  siembras:{title:'siembras',fields:[field(false),relation('lote','Lote','loteId'),relation('cultivo','Cultivo','tipoCultivoId'),date('fecha','Fecha de siembra'),column('estado','Estado',{values:['EN_CURSO','COSECHADA','PERDIDA']}),numeric('densidad','Densidad'),relation('campania','Campaña','campaniaId',false),note],note:'Una siembra en curso por lote. Para campañas anteriores, elegí Siembras anteriores e indicá su estado. No se crean cultivos ni campañas sin confirmar.',queryKeys:['siembras']},
  cosechas:{title:'cosechas agrícolas',fields:[relation('siembra','Siembra','siembraId',false),column('campo','Campo'),column('lote','Lote'),column('cultivo','Cultivo'),date('fechaSiembra','Fecha de siembra',false),date('fechaCosecha','Fecha de cosecha'),numeric('kgHa','Rendimiento kg/ha',true),numeric('totalKg','Total kg',true),{...numeric('humedad','Humedad'),max:100},note],note:'Primero registrá la siembra. Podés identificarla por lote, cultivo, campo y fecha, o elegirla en Resolver destinos. No se cambia el estado de la siembra.',queryKeys:['siembras']},
  aplicaciones:{title:'aplicaciones de insumos',fields:[relation('siembra','Siembra','siembraId',false),column('campo','Campo'),column('lote','Lote'),column('cultivo','Cultivo'),relation('insumo','Insumo','insumoId'),date('fecha','Fecha'),numeric('cantidad','Cantidad',true),column('unidad','Unidad',{required:true}),note],note:'Primero siembras e insumos. Se vincula cada aplicación a su siembra sin crear movimientos de stock ni gastos adicionales.',queryKeys:['siembras']},
  cultivos:{title:'cultivos frutihortícolas',fields:[field(),name,column('especie','Especie',{required:true}),column('sistema','Sistema',{required:true,values:['HUERTA','INVERNADERO','CAMPO_ABIERTO','MONTE_FRUTAL','OTRO']}),date('fechaInicio','Fecha de inicio'),column('variedad','Variedad'),date('fechaEstimadaCosecha','Fecha estimada de cosecha',false),numeric('superficieM2','Superficie m²'),numeric('cantidadPlantas','Cantidad de plantas',false,true),note],note:'Primero elegí o prepará el campo. Después importá sus cultivos y, por último, las cosechas.',queryKeys:['frutihorticultura']},
  cuadros:{title:'cuadros de yerba',fields:[field(),name,numeric('superficieHa','Superficie ha'),numeric('edadPlantacion','Edad de plantación',false,true),note],note:'Primero campos, después cuadros y luego cosechas. Los nombres se verifican dentro del campo.',queryKeys:['yerba','yerba-resumen']},
  'cosechas-fruti':{title:'cosechas frutihortícolas',fields:[relation('destinoCultivo','Cultivo de destino','cultivoId'),date('fechaCosecha','Fecha de cosecha'),numeric('kgPrimera','Kg primera'),numeric('kgSegunda','Kg segunda'),numeric('kgDescarte','Kg descarte'),column('destino','Destino'),note],note:'Primero importá los cultivos. Podés cargar varios destinos en la misma planilla, sin duplicar cultivo y fecha.',queryKeys:['frutihorticultura']},
  'cosechas-yerba':{title:'cosechas de yerba',fields:[relation('cuadro','Cuadro de destino','cuadroId'),date('fechaCosecha','Fecha de cosecha'),numeric('kgHojaVerde','Kg hoja verde',true,false,0.01),numeric('kgCanchada','Kg canchada'),numeric('jornales','Jornales'),note],note:'Primero los cuadros. Hoja verde debe ser mayor a cero y cada cuadro admite una cosecha por fecha.',queryKeys:['yerba','yerba-resumen']},
  tareas:{title:'tareas rurales',fields:[field(),column('titulo','Título',{required:true}),type(['SIEMBRA','COSECHA','FUMIGACION','FERTILIZACION','RIEGO','MANTENIMIENTO','VETERINARIA','OTRO']),date('fechaProgramada','Fecha programada'),date('fechaLimite','Fecha límite',false),column('prioridad','Prioridad',{values:['BAJA','MEDIA','ALTA','URGENTE']}),column('repetir','Repetición',{values:['UNICA','SEMANAL','QUINCENAL','MENSUAL']}),column('descripcion','Descripción'),note],note:'Las tareas se crean pendientes, sin modificar las existentes. Elegí un campo accesible.',queryKeys:['tareas']},
  mantenimientos:{title:'mantenimientos',fields:[type(['CAMBIO_ACEITE','REVISION_GENERAL','REPARACION','OTRO']),date('fecha','Fecha'),column('descripcion','Descripción'),numeric('horasUso','Horas de uso'),numeric('costo','Costo'),date('proximoMantenimiento','Próximo mantenimiento',false),note],note:'Solo para la maquinaria abierta. El historial no reduce el horómetro actual ni crea gastos en Finanzas.',queryKeys:['maquinarias']},
  'gastos-maquinaria':{title:'gastos de maquinaria',fields:[type(['COMBUSTIBLE','REPARACION','REPUESTO','SERVICIO','SEGURO','OTRO']),date('fecha','Fecha'),column('descripcion','Descripción',{required:true}),numeric('monto','Monto',true,false,0.01),note],note:'Solo para la maquinaria abierta. Estos gastos no crean movimientos adicionales en Finanzas.',queryKeys:['maquinarias']},
};
export function domainImportLimit(mode:DomainImportMode):number {
  return domainSpecs[mode].maxRows ?? 500;
}
export function domainImportWarnings(mode:DomainImportMode,rows:Record<string,string>[]):string[] {
  if(mode!=='registros-avicolas')return [];
  const missing=rows.filter(row=>['huevos','mortandad','alimentoKg'].some(key=>!row[key]?.trim())).length;
  return missing ? [`En ${missing} fila(s), huevos, mortandad o alimento están sin completar. El registro avícola actual guarda esos valores vacíos como 0. Si no conocés el dato, dejá la fila pendiente: no interpretes ese cero como una medición confirmada.`] : [];
}
const extraAliases:Record<string,string[]>={hectareas:['ha','has','superficie ha','superficie hectareas'],campo:['establecimiento'],lote:['potrero','cuadro'],cultivo:['grano','especie'],avesPresentes:['aves','cantidad aves'],alimentoKg:['alimento','consumo kg'],tipo:['actividad'],monto:['importe','valor'],fecha:['dia'],turno:['ordene'],animal:['animal','vaca','caravana'],densidad:['semillas por hectarea','kg ha'],galpon:['nombre galpon'],huevos:['produccion huevos'],mortandad:['bajas'],fechaCosecha:['cosecha'],kgHa:['rinde','rendimiento kg ha','rendimientoKgHa'],totalKg:['kg totales','produccion'],destinoCultivo:['cultivo'],cuadro:['cuadro'],campania:['campana','ciclo']};
for(const spec of Object.values(domainSpecs))for(const item of spec.fields)item.aliases=[...new Set([...item.aliases,...(extraAliases[item.id]??[])])];
export const importName = (value:string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[ _-]+/g,' ');
export const choiceLabel = (choice:ImportChoice) => choice.nombre+(choice.detail?' — '+choice.detail:'')+(choice.resourceType?' · '+choice.resourceType:'')+' · #'+choice.id;
export function resolveImportChoice(raw:string,options:ImportChoice[],label:string):ImportChoice {
  const matches=[...new Map(options.filter(item=>choiceLabel(item)===raw||[item.nombre,...(item.aliases??[])].some(name=>importName(name)===importName(raw))).map(item=>[item.resourceType+':'+item.id,item])).values()];
  if(matches.length!==1)throw Error(label+': '+(matches.length?'hay más de una coincidencia':'no se encontró el destino')+'. Usá Resolver destinos o preparalo primero.');
  return matches[0];
}
export function prepareDomainRow(mode:DomainImportMode,row:Record<string,string>,context:DomainContext={}):Record<string,unknown> {
  const data:Record<string,unknown>={};
  const choicesFor=(id:string)=>{
    const choices=id==='campania'?campaignImportChoices(context.choices?.[id]??[]):context.choices?.[id]??[];
    if(id==='recurso')return choices.filter(item=>importName(item.resourceType??'')===importName(row.recursoTipo??''));
    if(mode==='lluvias'&&id==='lote'&&row.campo){const campo=resolveImportChoice(row.campo,context.choices?.campo??[],'Campo');return choices.filter(item=>item.parentId===campo.id);}
    if((mode==='siembras'||mode==='siembras-historicas')&&id==='lote'&&row.campo){const campo=resolveImportChoice(row.campo,context.choices?.campo??[],'Campo');return choices.filter(item=>item.parentId===campo.id);}
    return choices;
  };
  for(const item of domainSpecs[mode].fields){
    const raw=row[item.id]?.trim()??'';
    if(!raw){if(item.required)throw Error('Falta '+item.label);continue;}
    if(item.relation){data[item.target!]=resolveImportChoice(raw,choicesFor(item.id),item.label).id;continue;}
    if(item.kind==='date'){data[item.id]=importDate(raw);continue;}
    if(item.kind){const value=Number(raw);if(!Number.isFinite(value)||value<(item.min??0)||(item.max!==undefined&&value>item.max)||(item.kind==='integer'&&!Number.isInteger(value)))throw Error(item.label+': número inválido');data[item.id]=value;continue;}
    if(item.values){const value=domainEnumValue(mode,item,raw);if(!value)throw Error(item.label+': usá '+item.values.join(', '));data[item.id]=value;continue;}
    data[item.id]=raw;
  }
  const datesAfter=(end:string,start:string)=>{if(data[end]&&data[start]&&String(data[end])<String(data[start]))throw Error('La fecha de finalización no puede ser anterior a la de inicio.');};
  if(context.existingNames?.some(value=>importName(value)===importName(String(data.nombre??''))))throw Error('El nombre ya está registrado. Excluí esta fila si ya lo importaste.');
  if(mode==='finanzas'&&context.member&&!data.campoId)throw Error('Elegí un campo asignado para este movimiento.');
  if(mode==='tareas')datesAfter('fechaLimite','fechaProgramada');
  if(mode==='mantenimientos')datesAfter('proximoMantenimiento','fecha');
  if(mode==='cultivos')datesAfter('fechaEstimadaCosecha','fechaInicio');
  if(mode==='campanias')datesAfter('fechaFin','fechaInicio');
  if(mode==='trabajos'){datesAfter('fechaEstimadaFin','fechaInicio');datesAfter('fechaRealFin','fechaInicio');if(data.estado==='COMPLETADA'&&!data.fechaRealFin)throw Error('Falta fecha real de finalización.');if(data.estado==='PENDIENTE'&&data.fechaRealFin)throw Error('Un trabajo pendiente no tiene finalización real.');if(data.fechaRealFin&&String(data.fechaRealFin)>new Date().toISOString().slice(0,10))throw Error('La finalización real no puede ser futura.');}
  if(mode==='lluvias'&&String(data.fecha)>new Date().toISOString().slice(0,10))throw Error('La lluvia medida no puede ser futura.');
  if((mode==='costos-reales'||mode==='costos-estimados')&&!/^\d+(?:\.\d{1,2})?$/.test(row.monto??''))throw Error('Monto ARS: usá hasta dos decimales.');
  if(mode==='preneces')datesAfter('fechaEstimadaParto','fechaInicio');
  if(['pesajes','preneces','controles-ganaderos','lotes-ganaderos'].includes(mode)){
    const dateField=mode==='preneces'?'fechaInicio':mode==='lotes-ganaderos'?'fechaIngreso':'fecha';
    if(String(data[dateField])>new Date().toISOString().slice(0,10))throw Error('El registro ganadero no puede tener fecha futura.');
  }
  if(mode==='cosechas-fruti'&&Number(data.kgPrimera??0)+Number(data.kgSegunda??0)+Number(data.kgDescarte??0)<=0)throw Error('Falta cantidad cosechada.');
  if(mode==='siembras'||mode==='siembras-historicas'){
    if(mode==='siembras-historicas'&&String(data.fecha)>new Date().toISOString().slice(0,10))throw Error('Una siembra histórica no puede tener fecha futura.');
    const lote=resolveImportChoice(row.lote,choicesFor('lote'),'Lote');
    if(data.campoId&&data.campoId!==lote.parentId)throw Error('El lote no pertenece al campo elegido.');
    delete data.campoId;
    if(data.campaniaId){const campaign=resolveImportChoice(row.campania,campaignImportChoices(context.choices?.campania??[]),'Campaña');if(campaign.date&&String(data.fecha)<campaign.date.slice(0,10)||campaign.endDate&&String(data.fecha)>campaign.endDate.slice(0,10))throw Error('La fecha no está dentro de la campaña.');}
    data.fechaSiembra=data.fecha;delete data.fecha;
    if(mode==='siembras'){if(data.estado&&data.estado!=='EN_CURSO')throw Error('El owner debe importar las siembras cosechadas o perdidas.');delete data.estado;}
  }
  if(mode==='cosechas'||mode==='aplicaciones'){
    let matches=context.choices?.siembra??[];
    if(row.siembra)matches=[resolveImportChoice(row.siembra,matches,'Siembra')];
    else matches=matches.filter(item=>{
      const parts=item.aliases??[];
      return importName(parts[0]??'')===importName(row.lote??'')&&importName(parts[1]??'')===importName(row.cultivo??'')&&(!row.campo||importName(item.parentName??'')===importName(row.campo))&&(!row.fechaSiembra||item.date?.slice(0,10)===importDate(row.fechaSiembra));
    });
    if(matches.length!==1)throw Error('Siembra no encontrada o ambigua. Elegila en Resolver destinos.');
    data.siembraId=matches[0].id;
    if(matches[0].date&&String(mode==='cosechas'?data.fechaCosecha:data.fecha)<matches[0].date.slice(0,10))throw Error('La fecha es anterior a la siembra.');
    for(const key of ['campo','lote','cultivo','fechaSiembra'])delete data[key];
    if(mode==='cosechas'){data.rendimientoKgHa=data.kgHa;delete data.kgHa;}
  }
  return data;
}
export function applyDomainDefaults(row:Record<string,string>,mapping:Partial<Record<string,string>>,defaults:Record<string,string>={}){
  return {...row,...Object.fromEntries(Object.entries(defaults).filter(([key])=>!mapping[key]))};
}
export function domainEnumValue(mode:DomainImportMode,field:DomainColumn,raw:string){
  const name=importName(raw);
  const aliases:Record<string,string>=(mode==='siembras-historicas'||mode==='siembras')&&field.id==='estado'?{sembrada:'EN_CURSO',sembrado:'EN_CURSO','en curso':'EN_CURSO',cosechada:'COSECHADA',cosechado:'COSECHADA',perdida:'PERDIDA',perdido:'PERDIDA'}:mode==='finanzas'&&field.id==='tipo'?{gasto:'EGRESO',gastos:'EGRESO',egresos:'EGRESO',ingresos:'INGRESO'}:mode==='finanzas'&&field.id==='categoria'?{insumos:'INSUMO',servicios:'SERVICIO',combustibles:'COMBUSTIBLE',otros:'OTRO'}:{};
  return field.values?.find(option=>importName(option)===name)||aliases[name];
}
export function domainValueProblems(mode:DomainImportMode,rows:Record<string,string>[],excluded:Record<number,boolean>={}){
  const groups=new Map<string,{key:string;field:DomainColumn;value:string;rows:number[]}>();
  for(const field of domainSpecs[mode].fields.filter(item=>item.values))rows.forEach((row,index)=>{
    if(excluded[index])return;
    const value=row[field.id]?.trim()??'';
    if((!value&&!field.required)||domainEnumValue(mode,field,value))return;
    const key=JSON.stringify([field.id,value]);const group=groups.get(key)??{key,field,value,rows:[]};group.rows.push(index);groups.set(key,group);
  });
  return [...groups.values()];
}
export function campaignPeriodProblems(mode:DomainImportMode,rows:Record<string,string>[],context:DomainContext,excluded:Record<number,boolean>={}){
  const groups=new Map<number,{campaign:ImportChoice;rows:number[];fechaInicio:string;fechaFin?:string}>();
  if(mode!=='siembras'&&mode!=='siembras-historicas')return [];
  rows.forEach((row,index)=>{
    if(excluded[index]||!row.campania?.trim()||!row.fecha)return;
    try{
      const campaign=resolveImportChoice(row.campania,campaignImportChoices(context.choices?.campania??[]),'Campaña');const date=importDate(row.fecha);
      const start=campaign.date?.slice(0,10);const end=campaign.endDate?.slice(0,10);
      if(!start||(!(date<start)&&(!end||date<=end)))return;
      const group=groups.get(campaign.id)??{campaign,rows:[],fechaInicio:start,...(end?{fechaFin:end}:{})};
      group.rows.push(index);if(date<group.fechaInicio)group.fechaInicio=date;if(group.fechaFin&&date>group.fechaFin)group.fechaFin=date;groups.set(campaign.id,group);
    }catch{return;}
  });
  return [...groups.values()];
}
export function campaignImportChoices(choices:ImportChoice[]):ImportChoice[]{
  return choices.map(choice=>{
    const years=choice.nombre.trim().match(/^(\d{4})\s*[/-]\s*(\d{2}|\d{4})$/);
    if(!years)return choice;
    const start=Number(years[1]);
    const end=years[2].length===4?Number(years[2]):Math.floor(start/100)*100+Number(years[2])+(Number(years[2])<start%100?100:0);
    return {...choice,aliases:[...(choice.aliases??[]),start+'/'+end,start+'-'+end,start+'/'+String(end).slice(-2),start+'-'+String(end).slice(-2)]};
  });
}
export function domainRelationOptions(mode:DomainImportMode,row:Record<string,string>,context:DomainContext,id:string):ImportChoice[]{
  let options=context.choices?.[id]??[];
  if(id==='campania')options=campaignImportChoices(options);
  if(id==='recurso')options=options.filter(item=>importName(item.resourceType??'')===importName(row.recursoTipo??''));
  if(id==='lote'&&row.campo&&['siembras','siembras-historicas','lluvias'].includes(mode)){
    const parent=resolveImportChoice(row.campo,context.choices?.campo??[],'Campo');options=options.filter(item=>item.parentId===parent.id);
  }
  return [...new Map(options.map(item=>[item.resourceType+':'+item.id,item])).values()];
}
export function domainRelationProblems(mode:DomainImportMode,rows:Record<string,string>[],context:DomainContext,excluded:Record<number,boolean>={}){
  const groups=new Map<string,{key:string;field:DomainColumn;value:string;rows:number[];options:ImportChoice[];ambiguous:boolean}>();
  for(const field of domainSpecs[mode].fields.filter(item=>item.relation))rows.forEach((row,index)=>{
    if(excluded[index])return;
    const value=row[field.id]?.trim()??'';
    const required=field.required||(mode==='finanzas'&&context.member&&field.id==='campo');
    if(!value&&!required)return;
    let options:ImportChoice[];
    try{options=domainRelationOptions(mode,row,context,field.id);}catch{return;}
    const matches=options.filter(item=>choiceLabel(item)===value||[item.nombre,...(item.aliases??[])].some(name=>importName(name)===importName(value)));
    if(matches.length===1)return;
    const key=JSON.stringify([field.id,value,field.id==='lote'?row.campo:field.id==='recurso'?row.recursoTipo:'']);
    const group=groups.get(key)??{key,field:{...field,required:Boolean(required)},value,rows:[],options:matches.length>1?matches:options,ambiguous:matches.length>1};
    group.rows.push(index);groups.set(key,group);
  });
  return [...groups.values()];
}
export function sowingImportIssues(mode:DomainImportMode,rows:Record<string,string>[],context:DomainContext,excluded:Record<number,boolean>={}){
  const issues:Record<number,string>={};
  if(mode!=='siembras'&&mode!=='siembras-historicas')return issues;
  const lots=new Map<number,number[]>();
  rows.forEach((row,index)=>{
    if(excluded[index]||!row.lote?.trim()||(mode==='siembras-historicas'&&domainEnumValue(mode,domainSpecs[mode].fields.find(item=>item.id==='estado')!,row.estado??'')!=='EN_CURSO'))return;
    try{const lot=resolveImportChoice(row.lote,domainRelationOptions(mode,row,context,'lote'),'Lote');lots.set(lot.id,[...(lots.get(lot.id)??[]),index]);}catch{return;}
  });
  for(const [lot,indices]of lots){
    const message=context.activeSowingLotIds?.includes(lot)?'Este lote ya tiene una siembra en curso. Revisá el estado: no se reemplazará el registro existente.':indices.length>1?'Este lote tiene más de una siembra marcada en curso. Revisá cuál sigue activa.':'';
    if(message)indices.forEach(index=>{issues[index]=message;});
  }
  return issues;
}
export function domainRowKey(mode:DomainImportMode,data:Record<string,unknown>):string {
  const keys:Record<DomainImportMode,string[]>={lluvias:['campoId','loteId','fecha'],trabajos:['usuarioOrganizacionId','recursoTipo','recursoId','titulo','fechaInicio'],'costos-estimados':['recursoTipo','recursoId','rubro','descripcion','monto','fecha'],'costos-reales':['actividadId','rubro','descripcion','monto','fecha'],'lotes-ganaderos':['nombre'],pesajes:['animalId','fecha'],preneces:['animalId','fechaInicio'],'controles-ganaderos':['loteGanaderoId','fecha'],campos:['nombre'],lotes:['campoId','nombre'],campanias:['nombre'],'siembras-historicas':['loteId','tipoCultivoId','fechaSiembra'],insumos:['nombre'],finanzas:['tipo','concepto','monto','fecha','campoId'],tambo:['animalId','fecha','turno'],galpones:['nombre'],'registros-avicolas':['galponId','fecha'],siembras:['loteId'],cosechas:['siembraId','fechaCosecha'],aplicaciones:['siembraId','insumoId','fecha'],cultivos:['campoId','nombre'],cuadros:['campoId','nombre'],'cosechas-fruti':['cultivoId','fechaCosecha'],'cosechas-yerba':['cuadroId','fechaCosecha'],tareas:['campoId','titulo','fechaProgramada'],mantenimientos:['tipo','fecha','descripcion','costo'],'gastos-maquinaria':['tipo','fecha','descripcion','monto']};
  return JSON.stringify(keys[mode].map(key=>typeof data[key]==='string'?importName(String(data[key])):data[key]??null));
}
