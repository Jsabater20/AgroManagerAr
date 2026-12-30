import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateAnimalDto, ImportarAnimalesDto } from './dto/ganado.dto';
import { GanadoService } from './ganado.service';
import { animalLabel, hasAnimalIdentity } from './animal-identity';

const base = { especie: 'BOVINO', sexo: 'HEMBRA', categoria: 'VACA' } as const;
describe('Identificación por nombre o caravana', () => {
  it.each([{ nombre: 'Ternero nuevo 1' }, { caravana: '0000123' }, { nombre: 'Luna', caravana: '0000123' }, { nombre: null, caravana: '0000123' }, { nombre: '  ', caravana: '0000123' }])('acepta al menos un dato significativo: %p', async identity => {
    expect(await validate(plainToInstance(CreateAnimalDto, { ...base, ...identity }))).toEqual([]);
  });
  it.each([{}, { nombre: '', caravana: '' }, { nombre: '   ', caravana: '\t' }, { nombre: null, caravana: null }, { nombre: 1, caravana: 'AR1' }, { nombre: 'Luna', caravana: 123 }])('rechaza identidad ausente o con tipos incorrectos: %p', async identity => {
    expect((await validate(plainToInstance(CreateAnimalDto, { ...base, ...identity }))).length).toBeGreaterThan(0);
  });
  it('aplica la misma regla a cada fila importada, incluida una caravana sin nombre', async () => {
    expect(await validate(plainToInstance(ImportarAnimalesDto, { animales: [{ ...base, caravana: '0000123' }, { ...base, nombre: 'Nuevo' }] }))).toEqual([]);
    expect((await validate(plainToInstance(ImportarAnimalesDto, { animales: [{ ...base }] }))).length).toBeGreaterThan(0);
  });
  it('no inventa nombres ni pierde los ceros de la caravana al mostrar la identificación', () => {
    expect(hasAnimalIdentity({ nombre: '  ', caravana: ' ' })).toBe(false);
    expect(animalLabel({ nombre: null, caravana: '0000123' })).toBe('Caravana 0000123');
    expect(animalLabel({ nombre: 'Nuevo', caravana: null })).toBe('Nuevo');
    expect(animalLabel({ id: 1, nombre: 'Luna', caravana: '001' })).toBe('Caravana 001 · Luna');
  });
});

describe('Alta y edición de identidad sin reemplazar al animal', () => {
  const prisma = { animal: { findUnique: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn() }, loteGanadero: { findMany: jest.fn() }, $transaction: jest.fn() } as any;
  const access = { requireModule: jest.fn() } as any;
  const plan = { checkAnimalesLimit: jest.fn(), checkAnimalesBatchLimit: jest.fn() } as any;
  const service = new GanadoService(prisma, plan, access);
  beforeEach(() => {
    jest.clearAllMocks();
    access.requireModule.mockResolvedValue({ esOwner: true });
    prisma.animal.findFirst.mockResolvedValue(null);
    prisma.animal.findMany.mockResolvedValue([]);
    prisma.animal.findUnique.mockResolvedValue({ id: 7, organizacionId: 3, ...base, nombre: 'Ternero nuevo', caravana: null });
    prisma.animal.create.mockImplementation(({ data }) => ({ id: 7, ...data }));
    prisma.animal.update.mockImplementation(({ where, data }) => ({ id: where.id, ...data }));
    prisma.$transaction.mockImplementation(callback => callback(prisma));
  });
  it('crea con caravana solamente y guarda el nombre realmente vacío', async () => {
    await service.create({ ...base, caravana: ' 0000123 ' }, 5, 3);
    expect(prisma.animal.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ nombre: null, caravana: '0000123' }) }));
  });
  it('crea con nombre provisorio sin fabricar una caravana', async () => {
    await service.create({ ...base, nombre: ' Ternero nuevo ' }, 5, 3);
    expect(prisma.animal.create.mock.calls[0][0].data).toMatchObject({ nombre: 'Ternero nuevo', caravana: null });
  });
  it('normaliza las nuevas caravanas sin perder sus ceros iniciales', async () => {
    await service.create({ ...base, caravana: ' 000ab ' }, 5, 3);
    expect(prisma.animal.create.mock.calls[0][0].data.caravana).toBe('000AB');
  });
  it('no permite un alta vacía aunque la llamada no pase por un DTO', async () => {
    await expect(service.create({ ...base, nombre: ' ', caravana: '' }, 5, 3)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.animal.create).not.toHaveBeenCalled();
  });
  it('agrega la caravana al mismo ID sin crear otro animal ni tocar su nombre o lote', async () => {
    await service.update(7, { caravana: '0000123' }, 5, 3);
    expect(prisma.animal.update.mock.calls[0][0]).toMatchObject({ where: { id: 7 }, data: { caravana: '0000123', nombre: undefined, loteGanaderoId: undefined } });
    expect(prisma.animal.create).not.toHaveBeenCalled();
    expect(prisma.animal.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ organizacionId: 3, id: { not: 7 } }) }));
  });
  it('puede quitar el nombre cuando conserva una caravana', async () => {
    prisma.animal.findUnique.mockResolvedValue({ id: 7, organizacionId: 3, ...base, nombre: 'Luna', caravana: '001' });
    await service.update(7, { nombre: '' }, 5, 3);
    expect(prisma.animal.update.mock.calls[0][0].data.nombre).toBeNull();
  });
  it('puede quitar la caravana si conserva un nombre', async () => {
    await service.update(7, { caravana: null }, 5, 3);
    expect(prisma.animal.update.mock.calls[0][0].data.caravana).toBeNull();
  });
  it.each([{ nombre: '', caravana: '' }, { nombre: null }, { nombre: '  ' }])('impide borrar el último identificador: %p', async changes => {
    await expect(service.update(7, changes, 5, 3)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.animal.update).not.toHaveBeenCalled();
  });
  it('rechaza caravanas usadas por otro animal, sin duplicar o renombrar al existente', async () => {
    prisma.animal.findFirst.mockResolvedValue({ id: 8 });
    await expect(service.update(7, { caravana: '0001' }, 5, 3)).rejects.toThrow('ya está registrada');
    expect(prisma.animal.update).not.toHaveBeenCalled();
  });
  it('importa caravanas sin nombres sin tratarlas como nombres vacíos repetidos', async () => {
    const result = await service.importarAnimales({ animales: [{ ...base, caravana: '0001' }, { ...base, caravana: '0002' }] }, 5, 3);
    expect(result.importados).toBe(2);
    expect(prisma.animal.create.mock.calls.map(([args]) => args.data.nombre)).toEqual([null, null]);
  });
  it('permite nombres iguales con caravanas distintas sin exigir confirmar coincidencias de nombre', async () => {
    await expect(service.importarAnimales({ animales: [{ ...base, nombre: 'Luna', caravana: '0001' }, { ...base, nombre: 'Luna', caravana: '0002' }] }, 5, 3)).resolves.toMatchObject({ importados: 2 });
  });
  it('rechaza una fila sin nombre ni caravana antes de escribir', async () => {
    await expect(service.importarAnimales({ animales: [{ ...base, nombre: '', caravana: '' }] }, 5, 3)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('mantiene revisión de nombres provisorios repetidos cuando no hay caravanas', async () => {
    await expect(service.importarAnimales({ animales: [{ ...base, nombre: 'Nuevo' }, { ...base, nombre: 'Nuevo' }] }, 5, 3)).rejects.toThrow('provisorios repetidos');
    await expect(service.importarAnimales({ confirmarCoincidencias: true, animales: [{ ...base, nombre: 'Nuevo' }, { ...base, nombre: 'Nuevo' }] }, 5, 3)).resolves.toMatchObject({ importados: 2 });
  });
});
