import { api } from './client';
import type { ImportSource } from '../lib/importSource';

export interface ImportHistoryItem { id:string;modulo:string;seccion:string;cantidad:number|null;origen:ImportSource|null;createdAt:string;revertidaAt:string|null;revertidaPorNombre:string|null;motivoReversion:string|null;usuario:{nombre:string}|null }
export interface ImportHistoryPage { items:ImportHistoryItem[];page:number;pages:number;total:number;esOwner:boolean }
export interface ImportHistoryDetail extends Omit<ImportHistoryItem,'usuario'|'modulo'> { esOwner:boolean;aviso:string;registros:Array<{modelo:string;id:number;nombre:string;caravana:string|null}> }
export interface ImportReverseReview { permitido:boolean;motivos:string[];total:number;totalMotivos?:number;token?:string }
export interface ReverseImportRequest { confirmarId:string;token:string;motivo:string }
export const importHistoryApi={
  list:(pagina:number,modulo?:string)=>api.get<ImportHistoryPage>('/importaciones/historial',{params:{pagina,modulo:modulo||undefined}}).then(response=>response.data),
  detail:(id:string)=>api.get<ImportHistoryDetail>('/importaciones/historial/'+id).then(response=>response.data),
  review:(id:string)=>api.get<ImportReverseReview>('/importaciones/historial/'+id+'/revision').then(response=>response.data),
  reverse:(id:string,body:ReverseImportRequest)=>api.post<{id:string;revertidaAt:string;eliminados:number;confirmacion:string;yaRevertida:boolean}>('/importaciones/historial/'+id+'/revertir',body).then(response=>response.data),
};
