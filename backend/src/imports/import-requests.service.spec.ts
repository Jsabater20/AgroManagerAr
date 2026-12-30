import { ConflictException } from '@nestjs/common';
import { ImportRequestsService, canonicalImport } from './import-requests.service';
import { GanadoService } from '../ganado/ganado.service';
import { MaquinariasService } from '../maquinarias/maquinarias.service';

describe('Confirmaciones de importación', () => {
  const confirmations = new Map<string, any>();
  const tx = {
    $executeRaw: jest.fn(),
    importacionConfirmada: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    animal: { findMany: jest.fn(), create: jest.fn() },
    maquinaria: { findMany: jest.fn(), create: jest.fn() },
    campo: { findFirst: jest.fn() },
    asignacionCampo: { findFirst: jest.fn() },
  };
  const prisma = { $transaction: jest.fn() } as any;
  const service = new ImportRequestsService(prisma);
  const execute = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    confirmations.clear();
    tx.importacionConfirmada.findUnique.mockImplementation(({ where }) => confirmations.get(JSON.stringify(where.organizacionId_usuarioId_modulo_clave)));
    tx.importacionConfirmada.create.mockImplementation(({ data }) => {
      const { organizacionId, usuarioId, modulo, clave } = data;
      confirmations.set(JSON.stringify({ organizacionId, usuarioId, modulo, clave }), data);
      return data;
    });
    prisma.$transaction.mockImplementation(callback => callback(tx));
    execute.mockResolvedValue({ importados: 1, ids: [7] });
  });

  it('normaliza propiedades sin perder el orden de las filas', () => {
    expect(canonicalImport({ second: 2, first: 1, missing: undefined })).toBe(canonicalImport({ first: 1, second: 2 }));
    expect(canonicalImport([1, 2])).not.toBe(canonicalImport([2, 1]));
  });

  it('conserva el origen inicial y no duplica por renombrar el archivo al reintentar', async () => {
    const source = { archivo: 'original.xlsx', hoja: 'Datos', filasLeidas: 1, filasExcluidas: 0 };
    await service.run(3, 7, 'ANIMALES', 'key', { animales: [], origenImportacion: source }, execute);
    await service.run(3, 7, 'ANIMALES', 'key', { animales: [], origenImportacion: { ...source, archivo: 'renombrado.xlsx' } }, execute);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(tx.importacionConfirmada.create.mock.calls[0][0].data.origen).toEqual(source);
  });

  it('no confirma un resumen de origen que no coincide con la cantidad guardada', async () => {
    await expect(service.run(3, 7, 'ANIMALES', 'key', { origenImportacion: { archivo: 'datos.xlsx', hoja: 'Datos', filasLeidas: 2, filasExcluidas: 0 } }, execute)).rejects.toThrow('resumen de filas');
    expect(tx.importacionConfirmada.create).not.toHaveBeenCalled();
  });

  it('guarda y recupera el resultado sin ejecutar de nuevo la escritura', async () => {
    const result = await service.run(3, 7, 'ANIMALES', 'key', { nombre: 'Vaca' }, execute);
    expect(await service.run(3, 7, 'ANIMALES', 'key', { nombre: 'Vaca' }, execute)).toEqual(result);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith(expect.any(Object));
    expect(tx.$executeRaw).toHaveBeenCalled();
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({ timeout: 60000 }));
  });

  it('rechaza la reutilización de una clave con otros datos', async () => {
    await service.run(3, 7, 'ANIMALES', 'key', { nombre: 'Vaca' }, execute);
    await expect(service.run(3, 7, 'ANIMALES', 'key', { nombre: 'Toro' }, execute)).rejects.toBeInstanceOf(ConflictException);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('separa las claves por organización, usuario y módulo', async () => {
    for (const [org, user, module] of [[3, 7, 'ANIMALES'], [4, 7, 'ANIMALES'], [3, 8, 'ANIMALES'], [3, 7, 'MAQUINARIAS']] as const) {
      await service.run(org, user, module, 'key', {}, execute);
    }
    expect(execute).toHaveBeenCalledTimes(4);
  });

  it('no confirma si la validación o escritura falla y permite reintentar', async () => {
    execute.mockRejectedValueOnce(new Error('Límite excedido'));
    await expect(service.run(3, 7, 'ANIMALES', 'key', {}, execute)).rejects.toThrow('Límite excedido');
    expect(tx.importacionConfirmada.create).not.toHaveBeenCalled();
    await service.run(3, 7, 'ANIMALES', 'key', {}, execute);
    expect(tx.importacionConfirmada.create).toHaveBeenCalledTimes(1);
  });

  it('el piloto ganadero valida el límite dentro de la transacción y recupera el resultado aun con el cupo completo', async () => {
    const plan = { checkAnimalesBatchLimit: jest.fn() } as any;
    const access = { requireModule: jest.fn().mockResolvedValue({ esOwner: true }) } as any;
    tx.animal.findMany.mockResolvedValue([]);
    tx.animal.create.mockImplementation(({ data }) => ({ id: 7, ...data }));
    const ganado = new GanadoService(prisma, plan, access, service);
    const payload = { idempotencyKey: 'key', animales: [{ nombre: 'Vaca', caravana: '01', especie: 'BOVINO', sexo: 'HEMBRA', categoria: 'VACA' }] } as any;
    const result = await ganado.importarAnimales(payload, 7, 3);
    expect(plan.checkAnimalesBatchLimit).toHaveBeenCalledWith(3, 1, expect.any(Object));
    plan.checkAnimalesBatchLimit.mockRejectedValue(new Error('Cupo completo'));
    expect(await ganado.importarAnimales(payload, 7, 3)).toEqual(result);
    expect(tx.animal.create).toHaveBeenCalledTimes(1);
    expect(plan.checkAnimalesBatchLimit).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('confirmar coincidencias no permite repetir caravanas existentes', async () => {
    const access = { requireModule: jest.fn().mockResolvedValue({ esOwner: true }) } as any;
    tx.animal.findMany.mockResolvedValue([{ caravana: '01' }]);
    const ganado = new GanadoService(prisma, {} as any, access, service);
    await expect(ganado.importarAnimales({ idempotencyKey: 'key', confirmarCoincidencias: true, animales: [{ nombre: 'Vaca', caravana: '01', especie: 'BOVINO', sexo: 'HEMBRA', categoria: 'VACA' }] } as any, 7, 3)).rejects.toThrow('Ya existe una caravana');
    expect(tx.animal.create).not.toHaveBeenCalled();
    expect(tx.importacionConfirmada.create).not.toHaveBeenCalled();
  });

  it('permite nombres de máquinas iguales tras revisar, pero nunca la misma patente', async () => {
    const access = { requireModule: jest.fn().mockResolvedValue({ esOwner: true }) } as any;
    const plan = { checkMaquinariasBatchLimit: jest.fn() } as any;
    tx.maquinaria.findMany.mockResolvedValue([{ nombre: 'Tractor', patente: 'AA123BB' }]);
    tx.maquinaria.create.mockImplementation(({ data }) => ({ id: 8, ...data }));
    const maquinarias = new MaquinariasService(prisma, access, service, plan);
    await expect(maquinarias.importar(7, 3, { idempotencyKey: 'one', confirmarCoincidencias: true, maquinarias: [{ nombre: 'Tractor', tipo: 'TRACTOR', patente: 'AA123BB' }] } as any)).rejects.toThrow('Ya existe');
    expect(tx.maquinaria.create).not.toHaveBeenCalled();
    await expect(maquinarias.importar(7, 3, { idempotencyKey: 'two', confirmarCoincidencias: true, maquinarias: [{ nombre: 'Tractor', tipo: 'TRACTOR', patente: 'AA456BB' }] } as any)).resolves.toEqual(expect.objectContaining({ importados: 1 }));
    expect(plan.checkMaquinariasBatchLimit).toHaveBeenCalledWith(3, 1, expect.any(Object));
  });

  it('el piloto de máquinas no vincula a un miembro con un campo no asignado', async () => {
    const access = { requireModule: jest.fn().mockResolvedValue({ esOwner: false, usuarioOrganizacionId: 22 }) } as any;
    const plan = { checkMaquinariasBatchLimit: jest.fn() } as any;
    tx.campo.findFirst.mockResolvedValue({ id: 5 });
    tx.asignacionCampo.findFirst.mockResolvedValue(null);
    const maquinarias = new MaquinariasService(prisma, access, service, plan);
    await expect(maquinarias.importar(7, 3, { idempotencyKey: 'key', maquinarias: [{ nombre: 'Tractor', tipo: 'TRACTOR', campoId: 5 }] } as any)).rejects.toThrow('No tenés acceso al campo');
    expect(tx.maquinaria.create).not.toHaveBeenCalled();
    expect(tx.importacionConfirmada.create).not.toHaveBeenCalled();
  });
});
