import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CampaniasService } from './campanias.service';
import { PrismaService } from '../prisma/prisma.service';

describe('Ampliación explícita de campañas', () => {
  function setup(fechaFin: Date | null = new Date('2026-12-31')) {
    const campaign = { id: 41, organizacionId: 3, fechaInicio: new Date('2026-07-01'), fechaFin };
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      organizacion: { findUnique: jest.fn().mockResolvedValue({ propietarioId: 7 }) },
      campania: { findFirst: jest.fn().mockResolvedValue(campaign), update: jest.fn().mockImplementation(async ({ data }) => ({ ...campaign, ...data })) },
    };
    const prisma = { $transaction: jest.fn().mockImplementation(async callback => callback(tx)) };
    return { service: new CampaniasService(prisma as unknown as PrismaService), tx, campaign };
  }

  it('amplía fechas conservando organización y bloqueo de importación', async () => {
    const { service, tx } = setup();
    const result = await service.ampliarPeriodo(41, 7, 3, { fechaInicio: '2010-01-01', fechaFin: '2027-01-01' });
    expect(result.fechaInicio).toEqual(new Date('2010-01-01'));
    expect(result.fechaFin).toEqual(new Date('2027-01-01'));
    expect(tx.$executeRaw).toHaveBeenCalled();
    expect(tx.campania.findFirst).toHaveBeenCalledWith({ where: { id: 41, organizacionId: 3 } });
    expect(tx.campania.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 41, organizacionId: 3 } }));
  });

  it('no reduce el período si cambió desde que se abrió la planilla', async () => {
    const { service, campaign } = setup();
    campaign.fechaInicio = new Date('2009-01-01');
    campaign.fechaFin = new Date('2028-12-31');
    const result = await service.ampliarPeriodo(41, 7, 3, { fechaInicio: '2010-01-01', fechaFin: '2027-01-01' });
    expect(result.fechaInicio).toEqual(campaign.fechaInicio);
    expect(result.fechaFin).toEqual(campaign.fechaFin);
  });

  it('no cierra una campaña abierta', async () => {
    const { service } = setup(null);
    expect((await service.ampliarPeriodo(41, 7, 3, { fechaInicio: '2010-01-01', fechaFin: '2027-01-01' })).fechaFin).toBeNull();
  });

  it('rechaza miembros y campañas de otra organización sin escribir', async () => {
    const { service, tx } = setup();
    await expect(service.ampliarPeriodo(41, 8, 3, { fechaInicio: '2010-01-01' })).rejects.toBeInstanceOf(ForbiddenException);
    tx.campania.findFirst.mockResolvedValue(null);
    await expect(service.ampliarPeriodo(41, 7, 3, { fechaInicio: '2010-01-01' })).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.campania.update).not.toHaveBeenCalled();
  });

  it('rechaza fechas invertidas antes de escribir', async () => {
    const { service, tx } = setup();
    await expect(service.ampliarPeriodo(41, 7, 3, { fechaInicio: '2027-01-01', fechaFin: '2026-01-01' })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});
