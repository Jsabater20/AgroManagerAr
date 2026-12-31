import { ConflictException, ForbiddenException } from '@nestjs/common';
import { SiembrasService } from './siembras.service';

describe('SiembrasService importaciones agrícolas', () => {
  const prisma = {
    lote: { findMany: jest.fn() },
    tipoCultivo: { findMany: jest.fn() },
    campania: { findMany: jest.fn() },
    siembra: { findFirst: jest.fn(), findMany: jest.fn(), findUnique: jest.fn() },
    cosecha: { findMany: jest.fn() },
    insumo: { findMany: jest.fn() },
    aplicacionInsumo: { findMany: jest.fn() },
    asignacionCampo: { findMany: jest.fn() },
    $transaction: jest.fn(),
  } as any;
  const planService = { checkSiembrasBatchLimit: jest.fn() } as any;
  const memberAccessService = { requireModule: jest.fn() } as any;
  const service = new SiembrasService(prisma, planService, memberAccessService);

  beforeEach(() => {
    jest.clearAllMocks();
    memberAccessService.requireModule.mockResolvedValue({ esOwner: true });
    planService.checkSiembrasBatchLimit.mockResolvedValue(undefined);
    prisma.lote.findMany.mockResolvedValue([{ id: 10 }]);
    prisma.tipoCultivo.findMany.mockResolvedValue([{ id: 20 }]);
    prisma.campania.findMany.mockResolvedValue([]);
    prisma.siembra.findFirst.mockResolvedValue(null);
    prisma.aplicacionInsumo.findMany.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(async (callback) => callback({
      siembra: { create: jest.fn().mockResolvedValue({ id: 30 }) },
      cosecha: { create: jest.fn().mockResolvedValue({ id: 40 }) },
      aplicacionInsumo: { create: jest.fn().mockResolvedValue({ id: 50 }) },
    }));
  });

  it('rechaza siembras cuando el miembro no tiene acceso al módulo', async () => {
    memberAccessService.requireModule.mockRejectedValue(new ForbiddenException());
    await expect(service.importar({ siembras: [{ loteId: 10, tipoCultivoId: 20, fechaSiembra: '2026-10-01' }] }, 7, 3)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('lista actuales e históricas de la organización aunque estén asociadas a una campaña', async () => {
    const rows = [{ id: 30, estado: 'COSECHADA', campaniaId: 41 }, { id: 31, estado: 'EN_CURSO', campaniaId: 41 }];
    prisma.siembra.findMany.mockResolvedValue(rows);
    expect(await service.findAll(7, 3)).toEqual(rows);
    expect(prisma.siembra.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { lote: { campo: { organizacionId: 3 } } },
      include: expect.objectContaining({ campania: { select: { id: true, nombre: true } } }),
    }));
  });

  it('mantiene el aislamiento por campos asignados al consultar como miembro', async () => {
    memberAccessService.requireModule.mockResolvedValue({ esOwner: false, usuarioOrganizacionId: 17 });
    prisma.siembra.findMany.mockResolvedValue([]);
    await service.findAll(8, 3);
    expect(prisma.siembra.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {
      lote: { campo: { organizacionId: 3, AsignacionCampo: { some: { usuarioOrganizacionId: 17, activo: true } } } },
    } }));
  });

  it('no vuelve a importar una aplicación que ya existe', async () => {
    prisma.siembra.findUnique.mockResolvedValue({ id: 30, lote: { campo: { organizacionId: 3, id: 1 } } });
    prisma.insumo.findMany.mockResolvedValue([{ id: 20 }]);
    prisma.aplicacionInsumo.findMany.mockResolvedValue([{ siembraId: 30, insumoId: 20, fecha: new Date('2026-12-01') }]);
    await expect(service.importarAplicaciones({ aplicaciones: [{ siembraId: 30, insumoId: 20, fecha: '2026-12-01', cantidad: 10, unidad: 'kg' }] }, 7, 3)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rechaza tipos de cultivo desconocidos antes de crear siembras', async () => {
    prisma.tipoCultivo.findMany.mockResolvedValue([]);
    await expect(service.importar({ siembras: [{ loteId: 10, tipoCultivoId: 99, fechaSiembra: '2026-10-01' }] }, 7, 3)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rechaza una cosecha anterior a la siembra', async () => {
    prisma.siembra.findMany.mockResolvedValue([{ id: 30, loteId: 10, fechaSiembra: new Date('2026-10-01'), cosechas: [] }]);
    await expect(service.importarCosechas({ cosechas: [{ siembraId: 30, fechaCosecha: '2026-09-30', rendimientoKgHa: 1000, totalKg: 1000 }] }, 7, 3)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rechaza la importación de aplicaciones siembra/insumo repetidas en la misma fecha', async () => {
    prisma.siembra.findUnique.mockResolvedValue({ id: 30, lote: { campo: { organizacionId: 3, id: 1 } } });
    prisma.insumo.findMany.mockResolvedValue([{ id: 20 }]);
    const row = { siembraId: 30, insumoId: 20, fecha: '2026-10-01', cantidad: 4, unidad: 'kg' };
    await expect(service.importarAplicaciones({ aplicaciones: [row, { ...row }] }, 7, 3)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
