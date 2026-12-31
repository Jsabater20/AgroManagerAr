import { api } from './client';
import type { WorkspaceImportMode } from '../lib/importWorkspace';
export interface ImportQuota { permitido: boolean; tecnico: number; pro: boolean; cupos: Array<{ destinoId?: number; actuales: number; limite: number | null; disponibles: number | null; solicitados: number }>; aviso: string }
export function quotaRequest(mode: WorkspaceImportMode, rows: Record<string, unknown>[]) {
  const key = mode === 'cosechas-fruti' ? 'cultivoId' : mode === 'cosechas-yerba' ? 'cuadroId' : '';
  const groups = new Map<number, number>();
  if (key) for (const row of rows) { const id = Number(row[key]); groups.set(id, (groups.get(id) ?? 0) + 1); }
  return { modulo: mode, cantidad: rows.length, grupos: [...groups].map(([destinoId, cantidad]) => ({ destinoId, cantidad })),...(mode==='trabajos'?{activas:rows.filter(row=>row.estado==='PENDIENTE').length}:{}) };
}
export async function checkImportQuota(mode: WorkspaceImportMode, rows: Record<string, unknown>[]): Promise<ImportQuota> {
  const response = await api.post<ImportQuota>('/importaciones/cupo', quotaRequest(mode, rows));
  return response.data;
}
export async function ensureImportQuota(mode: WorkspaceImportMode, rows: Record<string, unknown>[]) {
  const quota = await checkImportQuota(mode, rows);
  if (!quota.permitido) throw Object.assign(new Error('La selección supera el cupo actual. Excluí filas y volvé a confirmar.'), { response: { status: 409, data: { message: 'La selección supera el cupo actual. Excluí filas y volvé a confirmar.' } } });
}
