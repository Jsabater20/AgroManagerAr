import type { ImportSource } from '../lib/importSource';
import { api } from './client';
import type {
  CreateGastoDto,
  CreateMaquinariaDto,
  CreateMantenimientoDto,
  GastoMaquinaria,
  Maquinaria,
  MantenimientoMaquinaria,
} from './types';

export const maquinariasApi = {
  importarMantenimientos: (id: number, mantenimientos: CreateMantenimientoDto[], options?: {idempotencyKey:string;origenImportacion?:ImportSource}): Promise<{ importados: number }> =>
    api.post('/maquinarias/' + id + '/mantenimientos/importar', { mantenimientos , ...options }).then(response => response.data),
  importarGastos: (id: number, gastos: CreateGastoDto[], options?: {idempotencyKey:string;origenImportacion?:ImportSource}): Promise<{ importados: number }> =>
    api.post('/maquinarias/' + id + '/gastos/importar', { gastos , ...options }).then(response => response.data),
  getAll: async (): Promise<Maquinaria[]> => {
    const { data } = await api.get<Maquinaria[]>('/maquinarias');
    return data;
  },

  getOne: (id: number): Promise<Maquinaria> =>
    api.get(`/maquinarias/${id}`).then((r) => r.data),

  create: (dto: CreateMaquinariaDto): Promise<Maquinaria> =>
    api.post('/maquinarias', dto).then((r) => r.data),

  importar: (maquinarias: CreateMaquinariaDto[],options?:{idempotencyKey:string;confirmarCoincidencias:boolean;origenImportacion?:ImportSource}): Promise<{ importados: number }> =>
    api.post('/maquinarias/importar', { maquinarias,...options }).then((r) => r.data),

  update: (id: number, dto: Partial<CreateMaquinariaDto>): Promise<Maquinaria> =>
    api.patch(`/maquinarias/${id}`, dto).then((r) => r.data),

  remove: (id: number): Promise<void> =>
    api.delete(`/maquinarias/${id}`).then((r) => r.data),

  addMantenimiento: (
    id: number,
    dto: CreateMantenimientoDto,
  ): Promise<MantenimientoMaquinaria> =>
    api.post(`/maquinarias/${id}/mantenimientos`, dto).then((r) => r.data),

  removeMantenimiento: (id: number, mantenimientoId: number): Promise<void> =>
    api
      .delete(`/maquinarias/${id}/mantenimientos/${mantenimientoId}`)
      .then((r) => r.data),

  addGasto: (id: number, dto: CreateGastoDto): Promise<GastoMaquinaria> =>
    api.post(`/maquinarias/${id}/gastos`, dto).then((r) => r.data),

  removeGasto: (id: number, gastoId: number): Promise<void> =>
    api.delete(`/maquinarias/${id}/gastos/${gastoId}`).then((r) => r.data),
};
