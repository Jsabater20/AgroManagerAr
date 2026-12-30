import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FrutihorticulturaService } from './frutihorticultura.service';
import { YerbaService } from '../yerba/yerba.service';
import { ImportarCosechasFrutihorticolasDto } from './dto/frutihorticultura.dto';
import { ImportarCosechasYerbaDto } from '../yerba/dto/yerba.dto';
import { PrismaService } from '../prisma/prisma.service';
import { MemberAccessService } from '../organizations/member-access.service';
import { PlanService } from '../plan/plan.service';

describe.each(['fruti', 'yerba'])('Importación productiva %s', (mode) => {
  const repository = { findMany: jest.fn(), createMany: jest.fn() };
  const harvests = { findMany: jest.fn(), createMany: jest.fn() };
  const prisma = {
    campo: { findFirst: jest.fn() },
    cultivoFrutihorticola: repository,
    cuadroYerba: repository,
    cosechaFrutihorticola: harvests,
    cosechaYerba: harvests,
  };
  const access = { requireModule: jest.fn() };
  const plan = { isOrgPro: jest.fn(), getLimitesFree: () => ({ cultivosFrutihorticolas: 3, cuadrosYerba: 1 }) };
  const service = mode === 'fruti'
    ? new FrutihorticulturaService(prisma as unknown as PrismaService, access as unknown as MemberAccessService, plan as unknown as PlanService)
    : new YerbaService(prisma as unknown as PrismaService, access as unknown as MemberAccessService, plan as unknown as PlanService);
  const row = { campoId: 1, nombre: 'Norte', especie: 'Tomate', sistema: 'HUERTA' as const, fechaInicio: '2026-12-01' };
  const importRows = (rows = [row]) => service instanceof FrutihorticulturaService
    ? service.importarCultivos({ cultivos: rows }, 7, 2)
    : service.importarCuadros({ cuadros: rows }, 7, 2);
  beforeEach(() => {
    jest.clearAllMocks();
    access.requireModule.mockResolvedValue({ esOwner: true });
    prisma.campo.findFirst.mockResolvedValue({ id: 1 });
    repository.findMany.mockResolvedValue([]);
    repository.createMany.mockResolvedValue({ count: 1 });
    plan.isOrgPro.mockResolvedValue(true);
  });
  it('importa registros después de comprobar su ubicación', async () => {
    await expect(importRows()).resolves.toEqual({ importados: 1 });
    expect(repository.createMany).toHaveBeenCalledTimes(1);
  });
  it('rechaza duplicados existentes sin escribir', async () => {
    repository.findMany.mockResolvedValue([{ campoId: 1, nombre: 'Norte' }]);
    await expect(importRows()).rejects.toThrow();
    expect(repository.createMany).not.toHaveBeenCalled();
  });
  it('no escribe parcialmente cuando otra fila tiene un campo inválido', async () => {
    prisma.campo.findFirst.mockResolvedValueOnce({ id: 1 }).mockResolvedValueOnce(null);
    await expect(importRows([row, { ...row, campoId: 99, nombre: 'Sur' }])).rejects.toThrow();
    expect(repository.createMany).not.toHaveBeenCalled();
  });
  it('aplica el límite Free al lote completo', async () => {
    plan.isOrgPro.mockResolvedValue(false);
    await expect(importRows(Array.from({ length: 4 }, (_, index) => ({ ...row, nombre: 'Unidad ' + index })))).rejects.toThrow();
    expect(repository.createMany).not.toHaveBeenCalled();
  });
});

it('conserva y valida los identificadores de cosecha con whitelist', async () => {
  const fruti = plainToInstance(ImportarCosechasFrutihorticolasDto, { cosechas: [{ cultivoId: 1, fechaCosecha: '2026-12-01', kgPrimera: 2 }] });
  const yerba = plainToInstance(ImportarCosechasYerbaDto, { cosechas: [{ cuadroId: 2, fechaCosecha: '2026-12-01', kgHojaVerde: 20 }] });
  expect(await validate(fruti, { whitelist: true, forbidNonWhitelisted: true })).toHaveLength(0);
  expect(await validate(yerba, { whitelist: true, forbidNonWhitelisted: true })).toHaveLength(0);
  expect(fruti.cosechas[0].cultivoId).toBe(1);
  expect(yerba.cosechas[0].cuadroId).toBe(2);
});
