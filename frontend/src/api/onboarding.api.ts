import { api } from './client';
import type { CreateCampoDto, CreateLoteDto } from './types';

export interface OnboardingRequest { idempotencyKey:string;campo:CreateCampoDto;lote?:CreateLoteDto }
export interface OnboardingResult { id:number;nombre:string;conLote:boolean }
export async function createOnboardingCampo(payload:OnboardingRequest){
  return (await api.post<OnboardingResult>('/campos/inicio',payload)).data;
}
