import { camposApi } from './campos.api';
import { cultivosApi } from './cultivos.api';
import { campaniasApi } from './campanias.api';
import { siembrasApi } from './siembras.api';
import { insumosApi } from './insumos.api';
import { ganadoApi } from './ganado.api';
import { maquinariasApi } from './maquinarias.api';
import { avicolaApi } from './avicola.api';
import { frutihorticulturaApi } from './frutihorticultura.api';
import { yerbaApi } from './yerba.api';
import { organizacionesApi } from './organizaciones.api';
import { listActividades } from './actividades.api';
import { finanzasApi } from './finanzas.api';
import type { ImportChoice } from '../lib/domainImport';
import { animalLabel } from '../lib/animalIdentity';
import { siembraImportChoices } from '../lib/siembraImportChoices';
import type { DomainContext } from '../lib/domainImport';
import type { WorkspaceImportMode } from '../lib/importWorkspace';
import type { Animal, LoteGanadero, Maquinaria } from './types';

export interface WorkspaceImportContext {
  context?: DomainContext;
  animales?: Animal[];
  lotes?: LoteGanadero[];
  maquinarias?: Maquinaria[];
}

export async function loadWorkspaceImportContext(mode: WorkspaceImportMode, owner: boolean, organizacionId: number): Promise<WorkspaceImportContext> {
  if(['lluvias','trabajos','costos-estimados','costos-reales'].includes(mode)&&!owner)throw new Error('Solo el owner puede importar registros operativos y costos.');
  if(mode==='lluvias'){const fields=await camposApi.getAll();return {context:{choices:{campo:fields,lote:fields.flatMap(field=>(field.lotes??[]).map(lot=>({id:lot.id,nombre:lot.nombre,aliases:[lot.nombre+' — '+field.nombre],parentId:field.id})))}}};}
  if(mode==='costos-reales'){const active=await listActividades(organizacionId,{estado:'COMPLETADA',activo:true});const archived=await listActividades(organizacionId,{estado:'COMPLETADA',activo:false});const activities=[...new Map([...active,...archived].map(item=>[item.id,item])).values()];const movements=await finanzasApi.getAll();return {context:{choices:{actividad:activities.map(item=>({id:item.id,nombre:item.titulo+' — '+item.fechaInicio.slice(0,10),aliases:[item.titulo]})),movimiento:movements.filter(item=>item.tipo==='EGRESO'&&item.moneda==='ARS'&&item.origen!=='COSTO_PRODUCTIVO').map(item=>({id:item.id,nombre:item.concepto+' — '+item.fecha.slice(0,10)+' — '+item.monto+' ARS',aliases:[item.concepto]}))}}};}
  if(mode==='trabajos'||mode==='costos-estimados'){
    const fields=await camposApi.getAll();const sowings=await siembrasApi.getAll();const machines=await maquinariasApi.getAll();const campaigns=await campaniasApi.getAll();
    const resources:ImportChoice[]=[...fields.map(item=>({id:item.id,nombre:item.nombre,resourceType:'CAMPO'})),...fields.flatMap(field=>(field.lotes??[]).map(item=>({id:item.id,nombre:item.nombre+' — '+field.nombre,aliases:[item.nombre],resourceType:'LOTE'}))),...siembraImportChoices(sowings).map(item=>({...item,resourceType:'SIEMBRA'})),...machines.map(item=>({id:item.id,nombre:item.nombre,resourceType:'MAQUINARIA'})),...campaigns.map(item=>({id:item.id,nombre:item.nombre,resourceType:'CAMPANIA'}))];
    const members=mode==='trabajos'?await organizacionesApi.obtenerMiembros(organizacionId):[];
    return {context:{choices:{recurso:resources,miembro:members.filter(item=>item.activo).map(item=>({id:item.id,nombre:[item.usuario.nombre,item.usuario.apellido].filter(Boolean).join(' ')+' — '+item.usuario.email,aliases:[item.usuario.email,[item.usuario.nombre,item.usuario.apellido].filter(Boolean).join(' ')]}))}}};
  }
  if(['lotes-ganaderos','pesajes','preneces','controles-ganaderos'].includes(mode)&&!owner)throw new Error('Solo el owner puede importar historiales ganaderos.');
  if(mode==='lotes-ganaderos')return {context:{existingNames:(await ganadoApi.getLotes()).map(item=>item.nombre)}};
  if(mode==='controles-ganaderos')return {context:{choices:{loteGanadero:await ganadoApi.getLotes()}}};
  if(mode==='pesajes'||mode==='preneces'){const animals=await ganadoApi.getAll();return {context:{choices:{animal:animals.filter(animal=>mode==='pesajes'||(animal.sexo==='HEMBRA'&&animal.especie!=='AVIAR')).map(animal=>({id:animal.id,nombre:animalLabel(animal),aliases:[animal.nombre,animal.caravana].filter((value):value is string=>Boolean(value))}))}}};}
  if(['campos','lotes','campanias','siembras-historicas'].includes(mode)&&!owner)throw new Error('Solo el owner puede preparar la estructura e históricos.');
  if(mode==='campos')return {context:{existingNames:(await camposApi.getAll()).map(item=>item.nombre)}};
  if(mode==='campanias')return {context:{existingNames:(await campaniasApi.getAll()).map(item=>item.nombre)}};
  if (mode === 'animales') {
    const [animales, lotes] = await Promise.all([ganadoApi.getAll(), ganadoApi.getLotes()]);
    return { animales, lotes };
  }
  if (mode === 'maquinarias' || mode === 'mantenimientos' || mode === 'gastos-maquinaria') return { maquinarias: await maquinariasApi.getAll() };
  if (mode === 'insumos') return { context: { existingNames: (await insumosApi.getAll()).map(item => item.nombre) } };
  if (mode === 'tambo') {
    const animals = await ganadoApi.getAll();
    return { context: { choices: { animal: animals.filter(animal => animal.especie === 'BOVINO' && animal.sexo === 'HEMBRA').map(animal => ({ id: animal.id, nombre: animalLabel(animal), aliases: [animal.nombre, animal.caravana].filter((name): name is string => Boolean(name)) })) } } };
  }
  if (mode === 'galpones' || mode === 'registros-avicolas') {
    const galpones = await avicolaApi.getAll();
    return { context: mode === 'galpones' ? { existingNames: galpones.map(item => item.nombre) } : { choices: { galpon: galpones.filter(item => item.activo) } } };
  }
  if (mode === 'cosechas' || mode === 'aplicaciones') {
    const siembras = await siembrasApi.getAll();
    return { context: { choices: { siembra: siembraImportChoices(siembras), ...(mode === 'aplicaciones' ? { insumo: (await insumosApi.getAll()).map(item => ({ id: item.id, nombre: item.nombre, unit: item.unidad })) } : {}) } } };
  }
  if (mode === 'cosechas-fruti') {
    const cultivos = await frutihorticulturaApi.getAll();
    return { context: { choices: { destinoCultivo: cultivos.map(item => ({ id: item.id, nombre: item.nombre + ' — ' + item.campo.nombre, aliases: [item.nombre], date: item.fechaInicio })) } } };
  }
  if (mode === 'cosechas-yerba') {
    const cuadros = await yerbaApi.getAll();
    return { context: { choices: { cuadro: cuadros.map(item => ({ id: item.id, nombre: item.nombre + ' — ' + item.campo.nombre, aliases: [item.nombre] })) } } };
  }
  if (mode !== 'siembras'&&mode!=='siembras-historicas') {
    const campos = owner ? await camposApi.getAll() : (await organizacionesApi.obtenerMiembroActual(organizacionId)).campos;
    return { context: { member: !owner, choices: { campo: campos } } };
  }
  const campos = await camposApi.getAll();
  if (mode === 'siembras'||mode==='siembras-historicas') {
    const cultivos = await cultivosApi.getAll();
    const campanias = owner ? await campaniasApi.getAll() : [];
    const activeSowingLotIds=mode==='siembras'?(await siembrasApi.getAll()).filter(item=>item.estado==='EN_CURSO').map(item=>item.loteId):[];
    return { context: { activeSowingLotIds,choices: { campo: campos, lote: campos.flatMap(campo => (campo.lotes ?? []).map(lote => ({ id: lote.id, nombre: lote.nombre, aliases: [lote.nombre + ' — ' + campo.nombre], parentId: campo.id, parentName: campo.nombre }))), cultivo: cultivos, campania: campanias.map(item => ({ id: item.id, nombre: item.nombre, date: item.fechaInicio, endDate: item.fechaFin })) } } };
  }
  return { context: {} };
}
