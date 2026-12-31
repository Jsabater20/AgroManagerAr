import { MaquinariasService } from './maquinarias.service';
import { TipoMantenimiento, TipoGastoMaq, TipoMaquinaria } from './dto/maquinarias.dto';

describe('Cupos y permisos de importación de maquinarias', () => {
  const transaction = { maquinaria: { findMany: jest.fn(), create: jest.fn() }, campo: { findFirst: jest.fn() }, asignacionCampo: { findFirst: jest.fn() } };
  const prisma = { ...transaction, $transaction: jest.fn() };
  const access = { requireModule: jest.fn() };
  const plan = { checkMaquinariasBatchLimit: jest.fn() };
  const requests = { run: jest.fn() };
  const service = new MaquinariasService(prisma as never, access as never, requests as never, plan as never);
  const dto = { maquinarias: [{ nombre: 'Tractor', tipo: TipoMaquinaria.TRACTOR }] };

  beforeEach(() => {
    jest.resetAllMocks();
    access.requireModule.mockResolvedValue({ esOwner: true });
    transaction.maquinaria.findMany.mockResolvedValue([]);
    transaction.maquinaria.create.mockResolvedValue({ id: 1 });
    plan.checkMaquinariasBatchLimit.mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation(callback => callback(transaction));
  });

  it('valida el cupo dentro de la transacción aunque no haya clave de confirmación', async () => {
    await expect(service.importar(7, 3, dto)).resolves.toEqual({ importados: 1, maquinarias: [{ id: 1 }] });
    expect(plan.checkMaquinariasBatchLimit).toHaveBeenCalledWith(3, 1, transaction);
    expect(transaction.maquinaria.create).toHaveBeenCalledTimes(1);
  });

  it('no escribe al superar el cupo', async () => {
    plan.checkMaquinariasBatchLimit.mockRejectedValue(new Error('Plan Free: cupo superado'));
    await expect(service.importar(7, 3, dto)).rejects.toThrow('Plan Free');
    expect(transaction.maquinaria.create).not.toHaveBeenCalled();
  });

  it('usa la misma transacción al recibir una confirmación coordinada', async () => {
    await service.importar(7, 3, dto, transaction as never);
    expect(plan.checkMaquinariasBatchLimit).toHaveBeenCalledWith(3, 1, transaction);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rechaza un campo de otra organización antes de guardar', async () => {
    transaction.campo.findFirst.mockResolvedValue(null);
    await expect(service.importar(7, 3, { maquinarias: [{ ...dto.maquinarias[0], campoId: 99 }] })).rejects.toThrow('organización');
    expect(transaction.campo.findFirst).toHaveBeenCalledWith({ where: { id: 99, organizacionId: 3 }, select: { id: true } });
    expect(transaction.maquinaria.create).not.toHaveBeenCalled();
  });

  it('rechaza un campo no asignado al miembro', async () => {
    access.requireModule.mockResolvedValue({ esOwner: false, usuarioOrganizacionId: 20 });
    transaction.campo.findFirst.mockResolvedValue({ id: 8 });
    transaction.asignacionCampo.findFirst.mockResolvedValue(null);
    await expect(service.importar(7, 3, { maquinarias: [{ ...dto.maquinarias[0], campoId: 8 }] })).rejects.toThrow('acceso al campo');
    expect(transaction.maquinaria.create).not.toHaveBeenCalled();
  });

  it('no recupera confirmaciones si se revocó el permiso', async () => {
    access.requireModule.mockRejectedValue(new Error('Acceso revocado'));
    await expect(service.importar(7, 3, { ...dto, idempotencyKey: '41a8c393-a48a-4bb5-b3db-f931ad27b398' })).rejects.toThrow('revocado');
    expect(requests.run).not.toHaveBeenCalled();
    expect(transaction.maquinaria.create).not.toHaveBeenCalled();
  });
});

describe('Importación de historial de maquinarias', () => {
  const tx = { mantenimientoMaquinaria: { createMany: jest.fn() }, maquinaria: { update: jest.fn() } };
  const prisma = {
    maquinaria: { findUnique: jest.fn() },
    gastoMaquinaria: { createMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const access = { requireModule: jest.fn() };
  const service = new MaquinariasService(prisma as never, access as never);
  const row = { tipo: TipoMantenimiento.REVISION_GENERAL, fecha: '2026-12-01', horasUso: 200 };
  beforeEach(() => {
    jest.clearAllMocks();
    access.requireModule.mockResolvedValue({ esOwner: true });
    prisma.maquinaria.findUnique.mockResolvedValue({ id: 1, organizacionId: 3, horasUso: 500, mantenimientos: [], gastos: [] });
    tx.mantenimientoMaquinaria.createMany.mockResolvedValue({ count: 1 });
    prisma.gastoMaquinaria.createMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation(callback => callback(tx));
  });
  it('importa históricos sin reducir el horómetro actual', async () => {
    await expect(service.importarMantenimientos(1, 7, 3, { mantenimientos: [row] })).resolves.toEqual({ importados: 1 });
    expect(tx.maquinaria.update).not.toHaveBeenCalled();
  });
  it('actualiza el horómetro al máximo importado en la misma transacción', async () => {
    await service.importarMantenimientos(1, 7, 3, { mantenimientos: [{ ...row, horasUso: 800 }] });
    expect(tx.maquinaria.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { horasUso: 800 } });
  });
  it('rechaza maquinaria de otra organización', async () => {
    await expect(service.importarMantenimientos(1, 7, 99, { mantenimientos: [row] })).rejects.toThrow();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('rechaza fechas incoherentes sin guardar', async () => {
    await expect(service.importarMantenimientos(1, 7, 3, { mantenimientos: [{ ...row, proximoMantenimiento: '2026-11-01' }] })).rejects.toThrow();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('rechaza mantenimientos duplicados existentes', async () => {
    prisma.maquinaria.findUnique.mockResolvedValue({ id: 1, organizacionId: 3, mantenimientos: [{ ...row, fecha: new Date(row.fecha) }], gastos: [] });
    await expect(service.importarMantenimientos(1, 7, 3, { mantenimientos: [row] })).rejects.toThrow();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('importa gastos vinculados únicamente a la máquina autorizada', async () => {
    await expect(service.importarGastos(1, 7, 3, { gastos: [{ tipo: TipoGastoMaq.COMBUSTIBLE, fecha: '2026-12-01', descripcion: 'Gasoil', monto: 500 }] })).resolves.toEqual({ importados: 1 });
    expect(prisma.gastoMaquinaria.createMany.mock.calls[0][0].data[0].maquinariaId).toBe(1);
  });
  it('rechaza gastos duplicados dentro del archivo', async () => {
    const gasto = { tipo: TipoGastoMaq.COMBUSTIBLE, fecha: '2026-12-01', descripcion: 'Gasoil', monto: 500 };
    await expect(service.importarGastos(1, 7, 3, { gastos: [gasto, gasto] })).rejects.toThrow();
    expect(prisma.gastoMaquinaria.createMany).not.toHaveBeenCalled();
  });
});
