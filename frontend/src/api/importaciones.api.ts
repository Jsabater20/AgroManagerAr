import { api } from './client';
import type { CreateCampoDto,CreateLoteDto,CreateLoteGanaderoDto } from './types';
export type ImportRelationPayload =
  | {tipo:'CAMPO';campo:CreateCampoDto}
  | {tipo:'LOTE';campoId:number;lote:CreateLoteDto}
  | {tipo:'LOTE_GANADERO';loteGanadero:CreateLoteGanaderoDto};
export const importacionesApi={
  crearRelacion:(payload:ImportRelationPayload,idempotencyKey:string)=>api.post<{id:number;nombre:string;tipo:string}>('/importaciones/relaciones',{...payload,idempotencyKey}).then(response=>response.data),
};
