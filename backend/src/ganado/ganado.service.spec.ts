import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { GanadoService } from './ganado.service';
import type { ImportarAnimalesDto } from './dto/ganado.dto';

describe('GanadoService.importarAnimales', () => {
  const prisma = {
    animal: { findMany: jest.fn() },
    loteGanadero: { findMany: jest.fn() },
    $transaction: jest.fn(),
  } as any;
  const planService = { checkAnimalesBatchLimit: jest.fn() } as any;
  const memberAccessService = { requireModule: jest.fn() } as any;
  const service = new GanadoService(prisma, planService, memberAccessService);
  const dto: ImportarAnimalesDto = {
    animales: [{ nombre: 'Vaca 1', caravana: 'AR-01', especie: 'BOVINO', sexo: 'HEMBRA', categoria: 'VACA' }],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    memberAccessService.requireModule.mockResolvedValue({ esOwner: true });
    prisma.animal.findMany.mockResolvedValue([]);
    prisma.loteGanadero.findMany.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(async (callback) => callback({
      animal: { create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 1, ...data })) },
    }));
    planService.checkAnimalesBatchLimit.mockResolvedValue(undefined);
  });

  it('valida acceso y devuelve el total importado', async () => {
    const result = await service.importarAnimales(dto, 7, 3);
    expect(memberAccessService.requireModule).toHaveBeenCalledWith(7, 3, 'Ganadería');
    expect(planService.checkAnimalesBatchLimit).toHaveBeenCalledWith(3, 1);
    expect(result.importados).toBe(1);
  });

  it('rechaza caravanas repetidas en el archivo antes de guardar', async () => {
    const repeated = { ...dto, animales: [...dto.animales, { ...dto.animales[0] }] };
    await expect(service.importarAnimales(repeated, 7, 3)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('no guarda si la organización excede el límite del plan', async () => {
    planService.checkAnimalesBatchLimit.mockRejectedValue(new ForbiddenException());
    await expect(service.importarAnimales(dto, 7, 3)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rechaza un lote que no pertenece a la organización', async () => {
    const withLot = { animales: [{ ...dto.animales[0], loteGanaderoId: 22 }] };
    await expect(service.importarAnimales(withLot, 7, 3)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
