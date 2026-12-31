import { api } from './client';
import type { DomainImportMode } from '../lib/domainImport';
import type { ImportSource } from '../lib/importSource';

const destinations:Record<DomainImportMode,[string,string]>={
  lluvias:['/importaciones/operaciones/lluvias','registros'],trabajos:['/importaciones/operaciones/trabajos','registros'],'costos-estimados':['/importaciones/operaciones/costos-estimados','registros'],'costos-reales':['/importaciones/operaciones/costos-reales','registros'],
  'lotes-ganaderos':['/importaciones/ganaderia/lotes','registros'],pesajes:['/importaciones/ganaderia/pesajes','registros'],preneces:['/importaciones/ganaderia/preneces','registros'],'controles-ganaderos':['/importaciones/ganaderia/controles','registros'],
  campos:['/importaciones/agricultura/campos','campos'],lotes:['/importaciones/agricultura/lotes','lotes'],campanias:['/importaciones/agricultura/campanias','campanias'],'siembras-historicas':['/importaciones/agricultura/siembras-historicas','siembras'],
  insumos:['/insumos/importar','insumos'],finanzas:['/finanzas/importar','movimientos'],tambo:['/tambo/importar','registros'],
  galpones:['/avicola/galpones/importar','galpones'],'registros-avicolas':['/avicola/registros/importar','registros'],
  siembras:['/siembras/importar','siembras'],cosechas:['/siembras/cosechas/importar','cosechas'],aplicaciones:['/siembras/aplicaciones/importar','aplicaciones'],
  cultivos:['/frutihorticultura/importar','cultivos'],'cosechas-fruti':['/frutihorticultura/cosechas/importar','cosechas'],
  cuadros:['/yerba/cuadros/importar','cuadros'],'cosechas-yerba':['/yerba/cosechas/importar','cosechas'],tareas:['/tareas/importar','tareas'],
  mantenimientos:['/maquinarias/','mantenimientos'],'gastos-maquinaria':['/maquinarias/','gastos'],
};
export async function importDomainRows(mode:DomainImportMode,rows:Record<string,unknown>[],idempotencyKey:string,targetId?:number,origenImportacion?:ImportSource):Promise<number> {
  const [base,property]=destinations[mode];
  const historical=mode==='mantenimientos'||mode==='gastos-maquinaria';
  if(historical&&(!Number.isSafeInteger(targetId)||Number(targetId)<=0))throw Error('Abrí una maquinaria antes de importar su historial.');
  const path=historical?base+targetId+'/'+property+'/importar':base;
  const response=await api.post<{importados?:number;importadas?:number}>(path,{[property]:rows,idempotencyKey,origenImportacion});
  const count=response.data.importados??response.data.importadas;
  if(typeof count!=='number')throw Error('No se pudo confirmar el resumen. Reintentá la solicitud original.');
  return count;
}
