import { importDate } from './flexibleImport';
import type { ImportField } from './flexibleImport';

export type DomainImportMode = 'insumos'|'finanzas'|'tambo'|'galpones'|'registros-avicolas'|'siembras'|'cosechas'|'aplicaciones'|'cultivos'|'cuadros'|'cosechas-fruti'|'cosechas-yerba'|'tareas'|'mantenimientos'|'gastos-maquinaria';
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
export interface ImportChoice { id: number; nombre: string; aliases?: string[]; parentId?: number; parentName?: string; date?: string; endDate?: string|null; unit?: string }
export interface DomainContext { choices?: Record<string,ImportChoice[]>; existingNames?: string[]; member?: boolean }
const column = (id:string,label:string,options:Partial<DomainColumn>={}):DomainColumn => ({id,label,aliases:[label],...options});
const date = (id:string,label:string,required=true) => column(id,label,{kind:'date',required});
const numeric = (id:string,label:string,required=false,integer=false,min=0) => column(id,label,{kind:integer?'integer':'number',required,min});
const relation = (id:string,label:string,target:string,required=true) => column(id,label,{relation:true,target,required});
const note = column('observaciones','Observaciones',{aliases:['observaciones','notas','comentarios']});
const type = (values:string[]) => column('tipo','Tipo',{required:true,values});
const name = column('nombre','Nombre',{required:true});
const field = (required=true) => relation('campo','Campo','campoId',required);
const categories = ['COSECHA','VENTA_ANIMAL','INSUMO','SERVICIO','MANTENIMIENTO','VETERINARIA','COMBUSTIBLE','MANO_DE_OBRA','OTRO'];
export const domainSpecs:Record<DomainImportMode,{title:string;fields:DomainColumn[];note:string;queryKeys:string[]}> = {
  insumos:{title:'insumos',fields:[name,type(['FERTILIZANTE','HERBICIDA','FUNGICIDA','INSECTICIDA','SEMILLA','OTRO']),column('unidad','Unidad',{required:true}),column('descripcion','Descripción')],note:'Importá el catálogo antes de las aplicaciones. No modifica stock ni gastos.',queryKeys:['insumos']},
  finanzas:{title:'ingresos y gastos',fields:[type(['INGRESO','EGRESO']),column('concepto','Concepto',{required:true,aliases:['concepto','descripcion','detalle']}),numeric('monto','Monto',true,false,0.01),date('fecha','Fecha'),column('categoria','Categoría',{required:true,values:categories}),field(false),note],note:'Los movimientos históricos no crean compras, animales ni costos productivos. Los miembros deben indicar un campo asignado.',queryKeys:['finanzas','finanzas-resumen']},
  tambo:{title:'ordeñes',fields:[date('fecha','Fecha'),column('turno','Turno',{required:true,values:['MANANA','TARDE','UNICO']}),numeric('litros','Litros',true,false,0.01),relation('animal','Vaca / caravana','animalId',false),note],note:'Importá los animales primero si querés asociarlos. Dejar la vaca vacía registra el tanque general; no se inventan animales.',queryKeys:['tambo','tambo-resumen']},
  galpones:{title:'galpones avícolas',fields:[name,type(['POSTURA','ENGORDE','RECRIA','OTRO']),numeric('capacidad','Capacidad',false,true,1),note],note:'Primero los galpones y después sus registros diarios. No se crean registros de producción al importar un galpón.',queryKeys:['avicola','avicola-resumen']},
  'registros-avicolas':{title:'registros diarios avícolas',fields:[relation('galpon','Galpón','galponId'),date('fecha','Fecha'),numeric('avesPresentes','Aves presentes',true,true),numeric('huevos','Huevos',false,true),numeric('mortandad','Mortandad',false,true),numeric('alimentoKg','Alimento kg'),numeric('pesoPromedioGr','Peso promedio gr'),note],note:'Un registro por galpón activo y fecha. Creá o importá los galpones antes de cargar la producción.',queryKeys:['avicola','avicola-resumen']},
  siembras:{title:'siembras',fields:[field(false),relation('lote','Lote','loteId'),relation('cultivo','Cultivo','tipoCultivoId'),date('fecha','Fecha de siembra'),numeric('densidad','Densidad'),relation('campania','Campaña','campaniaId',false),note],note:'Orden: campos → lotes → tipos de cultivo → siembras. No se inventan cultivos, lotes ni campañas. Las nuevas siembras quedan en curso.',queryKeys:['siembras']},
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
const extraAliases:Record<string,string[]>={campo:['establecimiento'],lote:['potrero','cuadro'],cultivo:['grano','especie'],avesPresentes:['aves','cantidad aves'],alimentoKg:['alimento','consumo kg'],tipo:['actividad'],monto:['importe','valor'],fecha:['dia'],turno:['ordene'],animal:['animal','vaca','caravana'],densidad:['semillas por hectarea','kg ha'],galpon:['nombre galpon'],huevos:['produccion huevos'],mortandad:['bajas'],fechaCosecha:['cosecha'],kgHa:['rinde','rendimiento kg ha','rendimientoKgHa'],totalKg:['kg totales','produccion'],destinoCultivo:['cultivo'],cuadro:['cuadro'],campania:['campana','ciclo']};
for(const spec of Object.values(domainSpecs))for(const item of spec.fields)item.aliases=[...new Set([...item.aliases,...(extraAliases[item.id]??[])])];
export const importName = (value:string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[ _-]+/g,' ');
export const choiceLabel = (choice:ImportChoice) => choice.nombre+' · #'+choice.id;
export function resolveImportChoice(raw:string,options:ImportChoice[],label:string):ImportChoice {
  const matches=options.filter(item=>choiceLabel(item)===raw||[item.nombre,...(item.aliases??[])].some(name=>importName(name)===importName(raw)));
  if(matches.length!==1)throw Error(label+': '+(matches.length?'hay más de una coincidencia':'no se encontró el destino')+'. Usá Resolver destinos o preparalo primero.');
  return matches[0];
}
export function prepareDomainRow(mode:DomainImportMode,row:Record<string,string>,context:DomainContext={}):Record<string,unknown> {
  const data:Record<string,unknown>={};
  const choicesFor=(id:string)=>{
    const choices=context.choices?.[id]??[];
    if(mode==='siembras'&&id==='lote'&&row.campo){const campo=resolveImportChoice(row.campo,context.choices?.campo??[],'Campo');return choices.filter(item=>item.parentId===campo.id);}
    return choices;
  };
  for(const item of domainSpecs[mode].fields){
    const raw=row[item.id]?.trim()??'';
    if(!raw){if(item.required)throw Error('Falta '+item.label);continue;}
    if(item.relation){data[item.target!]=resolveImportChoice(raw,choicesFor(item.id),item.label).id;continue;}
    if(item.kind==='date'){data[item.id]=importDate(raw);continue;}
    if(item.kind){const value=Number(raw);if(!Number.isFinite(value)||value<(item.min??0)||(item.max!==undefined&&value>item.max)||(item.kind==='integer'&&!Number.isInteger(value)))throw Error(item.label+': número inválido');data[item.id]=value;continue;}
    if(item.values){const value=item.values.find(option=>importName(option)===importName(raw));if(!value)throw Error(item.label+': usá '+item.values.join(', '));data[item.id]=value;continue;}
    data[item.id]=raw;
  }
  const datesAfter=(end:string,start:string)=>{if(data[end]&&data[start]&&String(data[end])<String(data[start]))throw Error('La fecha de finalización no puede ser anterior a la de inicio.');};
  if(context.existingNames?.some(value=>importName(value)===importName(String(data.nombre??''))))throw Error('El nombre ya está registrado. Excluí esta fila si ya lo importaste.');
  if(mode==='finanzas'&&context.member&&!data.campoId)throw Error('Elegí un campo asignado para este movimiento.');
  if(mode==='tareas')datesAfter('fechaLimite','fechaProgramada');
  if(mode==='mantenimientos')datesAfter('proximoMantenimiento','fecha');
  if(mode==='cultivos')datesAfter('fechaEstimadaCosecha','fechaInicio');
  if(mode==='cosechas-fruti'&&Number(data.kgPrimera??0)+Number(data.kgSegunda??0)+Number(data.kgDescarte??0)<=0)throw Error('Falta cantidad cosechada.');
  if(mode==='siembras'){
    const lote=resolveImportChoice(row.lote,choicesFor('lote'),'Lote');
    if(data.campoId&&data.campoId!==lote.parentId)throw Error('El lote no pertenece al campo elegido.');
    delete data.campoId;
    if(data.campaniaId){const campaign=resolveImportChoice(row.campania,context.choices?.campania??[],'Campaña');if(campaign.date&&String(data.fecha)<campaign.date.slice(0,10)||campaign.endDate&&String(data.fecha)>campaign.endDate.slice(0,10))throw Error('La fecha no está dentro de la campaña.');}
    data.fechaSiembra=data.fecha;delete data.fecha;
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
export function domainRowKey(mode:DomainImportMode,data:Record<string,unknown>):string {
  const keys:Record<DomainImportMode,string[]>={insumos:['nombre'],finanzas:['tipo','concepto','monto','fecha','campoId'],tambo:['animalId','fecha','turno'],galpones:['nombre'],'registros-avicolas':['galponId','fecha'],siembras:['loteId'],cosechas:['siembraId','fechaCosecha'],aplicaciones:['siembraId','insumoId','fecha'],cultivos:['campoId','nombre'],cuadros:['campoId','nombre'],'cosechas-fruti':['cultivoId','fechaCosecha'],'cosechas-yerba':['cuadroId','fechaCosecha'],tareas:['campoId','titulo','fechaProgramada'],mantenimientos:['tipo','fecha','descripcion','costo'],'gastos-maquinaria':['tipo','fecha','descripcion','monto']};
  return JSON.stringify(keys[mode].map(key=>typeof data[key]==='string'?importName(String(data[key])):data[key]??null));
}
