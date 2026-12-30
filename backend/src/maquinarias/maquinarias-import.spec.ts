import { MaquinariasService } from './maquinarias.service';
import { TipoMantenimiento, TipoGastoMaq } from './dto/maquinarias.dto';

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
