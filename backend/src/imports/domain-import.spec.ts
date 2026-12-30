import { ForbiddenException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { InsumosService } from '../insumos/insumos.service';
import { FinanzasService } from '../finanzas/finanzas.service';
import { TamboService } from '../tambo/tambo.service';
import { AvicolaService } from '../avicola/avicola.service';
import { SiembrasService } from '../siembras/siembras.service';
import { FrutihorticulturaService } from '../frutihorticultura/frutihorticultura.service';
import { YerbaService } from '../yerba/yerba.service';
import { TareasService } from '../tareas/tareas.service';
import { MaquinariasService } from '../maquinarias/maquinarias.service';
import { ImportRequestsService } from './import-requests.service';
import { ImportarOrdenesDto } from '../tambo/dto/tambo.dto';
import { ImportarGalponesAvicolasDto, ImportarRegistrosAvicolasDto } from '../avicola/dto/avicola.dto';
import { ImportarCuadrosYerbaDto, ImportarCosechasYerbaDto } from '../yerba/dto/yerba.dto';
import { ImportarCultivosFrutihorticolasDto, ImportarCosechasFrutihorticolasDto } from '../frutihorticultura/dto/frutihorticultura.dto';
import { ImportarSiembrasDto, ImportarCosechasDto, ImportarAplicacionesDto } from '../siembras/dto/siembras.dto';
import { ImportarMovimientosDto } from '../finanzas/dto/finanzas.dto';
import { ImportarTareasDto } from '../tareas/dto/tareas.dto';
import { ImportarInsumosDto } from '../insumos/dto/insumos.dto';
import { ImportarMantenimientosDto, ImportarGastosMaquinariaDto } from '../maquinarias/dto/maquinarias.dto';

const key = '41a8c393-a48a-4bb5-b3db-f931ad27b398';
describe('Ampliación de confirmaciones a los módulos', () => {
  const prisma = { maquinaria: { findUnique: jest.fn() } } as any;
  const access = { requireModule: jest.fn() } as any;
  const plan = {} as any;
  const requests = { run: jest.fn() } as any;
  const dto = { idempotencyKey: key } as any;
  const insumos = new InsumosService(prisma, access, requests);
  const finanzas = new FinanzasService(prisma, access, requests);
  const tambo = new TamboService(prisma, access, plan, requests);
  const avicola = new AvicolaService(prisma, access, plan, requests);
  const siembras = new SiembrasService(prisma, plan, access, requests);
  const fruti = new FrutihorticulturaService(prisma, access, plan, requests);
  const yerba = new YerbaService(prisma, access, plan, requests);
  const tareas = new TareasService(prisma, access, requests);
  const maquinaria = new MaquinariasService(prisma, access, requests, plan);
  const cases = [
    ['INSUMOS', 'Insumos', () => insumos.importar(dto, 7, 3)],
    ['FINANZAS', 'Finanzas', () => finanzas.importar(7, 3, dto)],
    ['ORDENES', 'Ganadería', () => tambo.importar(dto, 7, 3)],
    ['GALPONES', 'Ganadería', () => avicola.importarGalpones(dto, 7, 3)],
    ['REGISTROS_AVICOLAS', 'Ganadería', () => avicola.importarRegistros(dto, 7, 3)],
    ['SIEMBRAS', 'Siembras', () => siembras.importar(dto, 7, 3)],
    ['COSECHAS', 'Siembras', () => siembras.importarCosechas(dto, 7, 3)],
    ['APLICACIONES', 'Insumos', () => siembras.importarAplicaciones(dto, 7, 3)],
    ['CULTIVOS_FRUTI', 'Cultivos', () => fruti.importarCultivos(dto, 7, 3)],
    ['COSECHAS_FRUTI', 'Cultivos', () => fruti.importarCosechas(dto, 7, 3)],
    ['CUADROS_YERBA', 'Cultivos', () => yerba.importarCuadros(dto, 7, 3)],
    ['COSECHAS_YERBA', 'Cultivos', () => yerba.importarCosechas(dto, 7, 3)],
    ['TAREAS', 'Tareas', () => tareas.importar(dto, 7, 3)],
    ['MANTENIMIENTOS_12', 'Maquinarias', () => maquinaria.importarMantenimientos(12, 7, 3, dto)],
    ['GASTOS_MAQUINARIA_12', 'Maquinarias', () => maquinaria.importarGastos(12, 7, 3, dto)],
  ] as const;
  beforeEach(() => {
    jest.clearAllMocks();
    requests.run.mockResolvedValue({ importados: 1 });
    access.requireModule.mockResolvedValue({ esOwner: true });
    prisma.maquinaria.findUnique.mockResolvedValue({ id: 12, organizacionId: 3 });
  });
  it.each(cases)('%s conserva contexto, permiso y confirmación', async (namespace, module, run) => {
    await run();
    expect(access.requireModule).toHaveBeenCalledWith(7, 3, module);
    expect(requests.run).toHaveBeenCalledWith(3, 7, namespace, key, dto, expect.any(Function));
  });
  it.each(cases)('%s no recupera resultados sin permiso vigente', async (_namespace, _module, run) => {
    access.requireModule.mockRejectedValue(new ForbiddenException());
    await expect(run()).rejects.toBeInstanceOf(ForbiddenException);
    expect(requests.run).not.toHaveBeenCalled();
  });
});

describe('Contrato de clave de confirmación en los DTOs', () => {
  const classes = [ImportarOrdenesDto, ImportarGalponesAvicolasDto, ImportarRegistrosAvicolasDto, ImportarCuadrosYerbaDto, ImportarCosechasYerbaDto, ImportarCultivosFrutihorticolasDto, ImportarCosechasFrutihorticolasDto, ImportarSiembrasDto, ImportarCosechasDto, ImportarAplicacionesDto, ImportarMovimientosDto, ImportarTareasDto, ImportarInsumosDto, ImportarMantenimientosDto, ImportarGastosMaquinariaDto];
  it.each(classes)('%p acepta UUID heredada y rechaza una clave inválida', async constructor => {
    const valid = await validate(plainToInstance(constructor, { idempotencyKey: key }), { whitelist: true, forbidNonWhitelisted: true });
    expect(valid.some(error => error.property === 'idempotencyKey')).toBe(false);
    const invalid = await validate(plainToInstance(constructor, { idempotencyKey: 'invalid' }));
    expect(invalid.some(error => error.property === 'idempotencyKey')).toBe(true);
  });
});

it('importa ordeñes históricos una sola vez con cupo y escritura en la misma transacción', async () => {
  let receipt: any;
  const tx = {
    $executeRaw: jest.fn(),
    importacionConfirmada: { findUnique: jest.fn().mockImplementation(() => receipt), create: jest.fn().mockImplementation(({ data }) => { receipt = data; return data; }) },
    registroOrdene: { findMany: jest.fn().mockResolvedValue([]), create: jest.fn().mockImplementation(({ data }) => ({ id: 1, ...data })) },
  };
  const prisma = { $transaction: jest.fn().mockImplementation(callback => callback(tx)) } as any;
  const access = { requireModule: jest.fn().mockResolvedValue({ esOwner: true }) } as any;
  const plan = { checkRegistrosOrdeneBatchLimit: jest.fn() } as any;
  const service = new TamboService(prisma, access, plan, new ImportRequestsService(prisma));
  const payload = { idempotencyKey: key, registros: [{ fecha: '2015-01-01', turno: 'MANANA', litros: 50 }] } as any;
  await service.importar(payload, 7, 3);
  plan.checkRegistrosOrdeneBatchLimit.mockRejectedValue(new ForbiddenException());
  expect((await service.importar(payload, 7, 3)).importados).toBe(1);
  expect(tx.registroOrdene.create).toHaveBeenCalledTimes(1);
  expect(tx.registroOrdene.create.mock.calls[0][0].data.fecha).toEqual(new Date('2015-01-01'));
  expect(plan.checkRegistrosOrdeneBatchLimit).toHaveBeenCalledTimes(1);
  expect(plan.checkRegistrosOrdeneBatchLimit).toHaveBeenCalledWith(3, 1, expect.any(Object));
});

it('no importa cosechas frutihortícolas anteriores al inicio del cultivo', async () => {
  const prisma = { cosechaFrutihorticola: { findMany: jest.fn().mockResolvedValue([]), createMany: jest.fn() } } as any;
  const access = { requireModule: jest.fn().mockResolvedValue({ esOwner: true }) } as any;
  const plan = { isOrgPro: jest.fn().mockResolvedValue(true) } as any;
  const service = new FrutihorticulturaService(prisma, access, plan);
  jest.spyOn(service, 'findOne').mockResolvedValue({ fechaInicio: new Date('2026-12-01') } as any);
  await expect(service.importarCosechas({ cosechas: [{ cultivoId: 1, fechaCosecha: '2025-01-01', kgPrimera: 100 }] }, 7, 3)).rejects.toThrow('anterior');
  expect(prisma.cosechaFrutihorticola.createMany).not.toHaveBeenCalled();
});
