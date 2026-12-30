import type { ImportSource } from '../lib/importSource';
import { api } from './client';
import type { TareaRural, CreateTareaDto, EstadoTarea, ResultadoEstadoTarea } from './types';

export const tareasApi = {
  importar: (tareas: CreateTareaDto[], options?: {idempotencyKey:string;origenImportacion?:ImportSource}): Promise<{ importados: number }> =>
    api.post('/tareas/importar', { tareas , ...options }).then(response => response.data),
  getAll: (): Promise<TareaRural[]> =>
    api.get('/tareas').then((r) => r.data),

  getOne: (id: number): Promise<TareaRural> =>
    api.get(`/tareas/${id}`).then((r) => r.data),

  create: (dto: CreateTareaDto): Promise<TareaRural> =>
    api.post('/tareas', dto).then((r) => r.data),

  update: (id: number, dto: Partial<CreateTareaDto>): Promise<TareaRural> =>
    api.patch(`/tareas/${id}`, dto).then((r) => r.data),

  updateEstado: (id: number, estado: EstadoTarea): Promise<ResultadoEstadoTarea> =>
    api.patch(`/tareas/${id}/estado`, { estado }).then((r) => r.data),

  remove: (id: number): Promise<void> =>
    api.delete(`/tareas/${id}`).then((r) => r.data),
};
