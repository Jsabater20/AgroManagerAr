import { ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TareasService } from './tareas.service';
import { ImportarTareasDto } from './dto/tareas.dto';

describe('Importación de tareas rurales', () => {
  const prisma = {
    campo: { findFirst: jest.fn() },
    asignacionCampo: { findFirst: jest.fn() },
    tareaRural: { findMany: jest.fn(), createMany: jest.fn() },
  };
  const access = { requireModule: jest.fn() };
  const service = new TareasService(prisma as never, access as never);
  const payload = () => plainToInstance(ImportarTareasDto, { tareas: [{ titulo: 'Revisar alambrado', tipo: 'MANTENIMIENTO', fechaProgramada: '2026-12-30', campoId: 1 }] });
  beforeEach(() => {
    jest.clearAllMocks();
    access.requireModule.mockResolvedValue({ esOwner: true });
    prisma.campo.findFirst.mockResolvedValue({ id: 1 });
    prisma.tareaRural.findMany.mockResolvedValue([]);
    prisma.tareaRural.createMany.mockResolvedValue({ count: 1 });
  });
  it('importa tareas sin alterar su estado ni generar repeticiones anticipadas', async () => {
    await expect(service.importar(payload(), 7, 3)).resolves.toEqual({ importados: 1 });
    expect(prisma.tareaRural.createMany.mock.calls[0][0].data[0]).not.toHaveProperty('estado');
  });
  it('rechaza filas duplicadas antes de escribir', async () => {
    const dto = payload(); dto.tareas.push({ ...dto.tareas[0] });
    await expect(service.importar(dto, 7, 3)).rejects.toThrow();
    expect(prisma.tareaRural.createMany).not.toHaveBeenCalled();
  });
  it('rechaza tareas existentes antes de escribir', async () => {
    prisma.tareaRural.findMany.mockResolvedValue([{ ...payload().tareas[0], fechaProgramada: new Date('2026-12-30') }]);
    await expect(service.importar(payload(), 7, 3)).rejects.toThrow();
    expect(prisma.tareaRural.createMany).not.toHaveBeenCalled();
  });
  it('no guarda parcialmente ante un campo inválido', async () => {
    prisma.campo.findFirst.mockResolvedValueOnce({ id: 1 }).mockResolvedValueOnce(null);
    const dto = payload(); dto.tareas.push({ ...dto.tareas[0], titulo: 'Otra', campoId: 99 });
    await expect(service.importar(dto, 7, 3)).rejects.toThrow();
    expect(prisma.tareaRural.createMany).not.toHaveBeenCalled();
  });
  it('rechaza campos no asignados a un miembro', async () => {
    access.requireModule.mockResolvedValue({ esOwner: false, usuarioOrganizacionId: 9 });
    prisma.asignacionCampo.findFirst.mockResolvedValue(null);
    await expect(service.importar(payload(), 7, 3)).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('rechaza fechas límite anteriores', async () => {
    const dto = payload(); dto.tareas[0].fechaLimite = '2026-12-01';
    await expect(service.importar(dto, 7, 3)).rejects.toThrow();
    expect(prisma.tareaRural.createMany).not.toHaveBeenCalled();
  });
  it('valida columnas no admitidas y enums con whitelist', async () => {
    const dto = payload();
    expect(await validate(dto, { whitelist: true, forbidNonWhitelisted: true })).toHaveLength(0);
    const invalid = plainToInstance(ImportarTareasDto, { tareas: [{ ...dto.tareas[0], tipo: 'DESCONOCIDO', estado: 'COMPLETADA' }] });
    expect((await validate(invalid, { whitelist: true, forbidNonWhitelisted: true })).length).toBeGreaterThan(0);
  });
});
