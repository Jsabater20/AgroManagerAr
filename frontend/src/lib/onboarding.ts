import type { ActividadProductiva } from '../api/organizaciones.api';

export const onboardingActivities:Array<{id:ActividadProductiva;label:string;section:string}>=[
  {id:'AGRICOLA',label:'Agricultura y pasturas',section:'siembras'},
  {id:'GANADERIA',label:'Ganadería',section:'ganado'},
  {id:'TAMBO',label:'Tambo',section:'tambo'},
  {id:'AVICOLA',label:'Avícola',section:'avicola'},
  {id:'FRUTIHORTICOLA',label:'Frutihorticultura',section:'frutihorticultura'},
  {id:'YERBA',label:'Yerba mate',section:'yerba'},
];
export function onboardingKey(userId?:number,orgId?:number){
  return typeof userId==='number'&&Number.isSafeInteger(userId)&&userId>0&&typeof orgId==='number'&&Number.isSafeInteger(orgId)&&orgId>0?`agromanager:onboarding:v2:${userId}:${orgId}`:null;
}
export function readOnboarding(storage:Pick<Storage,'getItem'>,key:string|null){
  if(!key)return true;
  try{return storage.getItem(key)==='1';}catch{return false;}
}
export function completeOnboarding(storage:Pick<Storage,'setItem'>,key:string|null){
  if(!key)return false;
  try{storage.setItem(key,'1');return true;}catch{return false;}
}
export function prepareOnboardingCampo(values:{nombre:string;hectareas:string;loteNombre:string;loteHa:string;actividades:ActividadProductiva[]}){
  const hectareas=Number(values.hectareas);
  if(!values.nombre.trim()||!Number.isFinite(hectareas)||hectareas<0.1)throw new Error('Completá el nombre y al menos 0,1 hectáreas del campo.');
  const hasLote=Boolean(values.loteNombre.trim()||values.loteHa.trim());
  const loteHa=Number(values.loteHa);
  if(hasLote&&(!values.loteNombre.trim()||!Number.isFinite(loteHa)||loteHa<0.1||loteHa>hectareas))throw new Error('El lote necesita nombre y al menos 0,1 hectáreas, sin superar el campo.');
  return {campo:{nombre:values.nombre.trim(),hectareas,actividades:[...new Set(values.actividades)]},...(hasLote?{lote:{nombre:values.loteNombre.trim(),hectareas:loteHa}}:{})};
}
