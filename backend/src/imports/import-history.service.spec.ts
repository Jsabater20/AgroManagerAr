import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { captureImport, delegateName, modelDefinitions, moduleKey, scalarSnapshot } from './import-manifest';
import { ImportHistoryService } from './import-history.service';
import { ImportRequestsService } from './import-requests.service';

const receiptId = '8b1d4539-e548-481f-b0c5-583712f2c268';
const animal = { id: 1, usuarioId: 7, nombre: 'Vaca', caravana: 'AR-01', especie: 'BOVINO', sexo: 'HEMBRA', categoria: 'VACA', peso: 200, fechaNacimiento: null, observaciones: null, createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-01'), organizacionId: 3, loteGanaderoId: null };
function receipt() {
  return { id: receiptId, modulo: 'ANIMALES', clave: 'original-key', organizacionId: 3, usuarioId: 7, cantidad: 1, trazabilidad: { version: 1, creados: [{ modelo: 'Animal', id: 1, datos: scalarSnapshot('Animal', animal) }], modificados: [], incompatible: false }, origen: null, revertidaAt: null, createdAt: new Date() };
}
describe('Historial y reversión controlada', () => {
  let stored: any;
  let tx: any;
  let service: ImportHistoryService;
  beforeEach(() => {
    stored = receipt();
    tx = Object.fromEntries(modelDefinitions.map(model => [delegateName(model.name), { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn(), deleteMany: jest.fn().mockResolvedValue({ count: 1 }), update: jest.fn() }]));
    tx.$executeRaw = jest.fn();
    tx.$transaction = jest.fn().mockImplementation(callback => callback(tx));
    tx.organizacion.findUnique.mockResolvedValue({ propietarioId: 7 });
    tx.usuario.findUnique.mockResolvedValue({ nombre: 'Owner' });
    tx.animal.findMany.mockResolvedValue([{ ...animal }]);
    tx.importacionConfirmada.findFirst.mockImplementation(({ where }) => where.organizacionId && where.organizacionId !== stored.organizacionId ? null : stored);
    tx.importacionConfirmada.findUnique.mockImplementation(() => stored);
    tx.importacionConfirmada.update.mockImplementation(({ data }) => { stored = { ...stored, ...data }; return stored; });
    service = new ImportHistoryService(tx);
  });
  async function confirmation() {
    const preview = await service.preview(receiptId, 7, 3);
    return { confirmarId: receiptId, token: preview.token!, motivo: 'Planilla incorrecta' };
  }
  it('una revisión no modifica ni elimina registros', async () => {
    expect((await service.preview(receiptId, 7, 3)).permitido).toBe(true);
    expect(tx.animal.deleteMany).not.toHaveBeenCalled();
    expect(tx.importacionConfirmada.update).not.toHaveBeenCalled();
  });
  it('elimina solo IDs importados y conserva quién, cuándo y por qué se revirtió', async () => {
    const result = await service.reverse(receiptId, 7, 3, await confirmation());
    expect(result.eliminados).toBe(1);
    expect(tx.animal.deleteMany).toHaveBeenCalledWith({ where: { id: { in: [1] }, organizacionId: 3 } });
    expect(stored.revertidaPorId).toBe(7);
    expect(stored.revertidaPorNombre).toBe('Owner');
    expect(stored.motivoReversion).toBe('Planilla incorrecta');
    expect(stored.trazabilidad.creados).toHaveLength(1);
    expect(tx.$executeRaw.mock.calls.some(call => call[0]?.sql?.includes('LOCK TABLE'))).toBe(true);
  });
  it('repetir la reversión recupera su resultado sin borrar otra vez', async () => {
    const body = await confirmation();
    await service.reverse(receiptId, 7, 3, body);
    expect((await service.reverse(receiptId, 7, 3, body)).yaRevertida).toBe(true);
    expect(tx.animal.deleteMany).toHaveBeenCalledTimes(1);
  });
  it('no permite reutilizar una confirmación de importación revertida', async () => {
    stored.revertidaAt = new Date();
    const execute = jest.fn();
    await expect(new ImportRequestsService(tx).run(3, 7, 'ANIMALES', 'original-key', {}, execute)).rejects.toBeInstanceOf(ConflictException);
    expect(execute).not.toHaveBeenCalled();
  });
  it('no revierte una carga de otra organización', async () => {
    await expect(service.preview(receiptId, 7, 99)).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.animal.deleteMany).not.toHaveBeenCalled();
  });
  it('bloquea modificaciones posteriores, incluso entre revisión y confirmación', async () => {
    const body = await confirmation();
    tx.animal.findMany.mockResolvedValue([{ ...animal, nombre: 'Nombre actualizado' }]);
    await expect(service.reverse(receiptId, 7, 3, body)).rejects.toThrow('modificado');
    expect(tx.animal.deleteMany).not.toHaveBeenCalled();
  });
  it('bloquea registros faltantes o movidos sin hacer reversión parcial', async () => {
    tx.animal.findMany.mockResolvedValue([]);
    expect((await service.preview(receiptId, 7, 3)).permitido).toBe(false);
    expect(tx.animal.deleteMany).not.toHaveBeenCalled();
  });
  it.each(['prenez', 'registroPeso', 'registroOrdene'])('bloquea dependencias en %s aunque el FK tenga Cascade o SetNull', async delegate => {
    tx[delegate].count.mockResolvedValue(1);
    expect((await service.preview(receiptId, 7, 3)).permitido).toBe(false);
    expect(tx.animal.deleteMany).not.toHaveBeenCalled();
  });
  it.each(['asignacionRecurso', 'asignacionPermiso', 'actividadMiembro', 'evidencia'])('bloquea vínculos lógicos en %s sin FK', async delegate => {
    tx[delegate].count.mockResolvedValue(1);
    expect((await service.preview(receiptId, 7, 3)).permitido).toBe(false);
  });
  it('detecta dependencias agregadas después de la revisión', async () => {
    const body = await confirmation();
    tx.registroOrdene.count.mockResolvedValue(1);
    await expect(service.reverse(receiptId, 7, 3, body)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.animal.deleteMany).not.toHaveBeenCalled();
  });
  it('rechaza tokens obsoletos e IDs de confirmación distintos', async () => {
    await expect(service.reverse(receiptId, 7, 3, { confirmarId: receiptId, token: 'bad', motivo: 'Error de carga' })).rejects.toBeInstanceOf(ConflictException);
    await expect(service.reverse(receiptId, 7, 3, { confirmarId: 'another', token: 'bad', motivo: 'Error de carga' })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.animal.deleteMany).not.toHaveBeenCalled();
  });
  it('bloquea cargas anteriores sin snapshots y preparaciones independientes', async () => {
    stored.trazabilidad = null;
    expect((await service.preview(receiptId, 7, 3)).permitido).toBe(false);
    stored = { ...receipt(), modulo: 'RELACION_CAMPO' };
    expect((await service.preview(receiptId, 7, 3)).permitido).toBe(false);
  });
  it('no restaura ni borra automáticamente cuando hubo cambios preexistentes', async () => {
    stored.trazabilidad.modificados.push({ modelo: 'Maquinaria', id: 12 });
    expect((await service.preview(receiptId, 7, 3)).motivos.join(' ')).toContain('horómetro');
  });
  it('exige que la cantidad y los IDs estén completamente identificados', async () => {
    stored.cantidad = 2;
    expect((await service.preview(receiptId, 7, 3)).permitido).toBe(false);
    expect(tx.animal.deleteMany).not.toHaveBeenCalled();
  });
  it('no permite confirmar si no se eliminó exactamente el conjunto previsto', async () => {
    const body = await confirmation();
    tx.animal.deleteMany.mockResolvedValue({ count: 0 });
    await expect(service.reverse(receiptId, 7, 3, body)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.importacionConfirmada.update).not.toHaveBeenCalled();
  });
  it('limita el historial del miembro a sus cargas y módulos vigentes, sin snapshots privados', async () => {
    tx.organizacion.findUnique.mockResolvedValue({ propietarioId: 99 });
    tx.usuarioOrganizacion.findUnique.mockResolvedValue({ activo: true, VisibilidadModulo: [{ moduloNombre: 'Ganadería' }] });
    tx.importacionConfirmada.findMany.mockResolvedValue([]);
    await service.list(7, 3);
    const where = tx.importacionConfirmada.findMany.mock.calls[0][0].where.AND[0];
    expect(where.usuarioId).toBe(7);
    expect(where.organizacionId).toBe(3);
    expect(where.OR.some(item => item.modulo === 'FINANZAS')).toBe(false);
    expect((await service.detail(receiptId, 7, 3)).registros).toEqual([]);
    await expect(service.preview(receiptId, 7, 3)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.reverse(receiptId, 7, 3, { confirmarId: receiptId, token: '', motivo: 'Error de carga' })).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('no da acceso al historial a miembros inactivos', async () => {
    tx.organizacion.findUnique.mockResolvedValue({ propietarioId: 99 });
    tx.usuarioOrganizacion.findUnique.mockResolvedValue({ activo: false });
    await expect(service.list(7, 3)).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('Captura transaccional de registros', () => {
  it('captura los IDs reales de createMany sin inferir rangos ni comparar toda la base', async () => {
    let nextId = 30;
    const delegate = { create: jest.fn().mockImplementation(({ data }) => ({ ...animal, ...data, id: ++nextId })), createMany: jest.fn() };
    const tx = { animal: delegate } as any;
    const { result, manifest } = await captureImport(tx, 'ANIMALES', client => client.animal.createMany({ data: [{ ...animal, id: undefined }, { ...animal, id: undefined }] }));
    expect(result.count).toBe(2);
    expect(manifest?.creados.map(row => row.id)).toEqual([31, 32]);
    expect(manifest?.creados[0].datos.updatedAt).toBe('2026-01-01T00:00:00.000Z');
    expect(delegate.createMany).not.toHaveBeenCalled();
  });
  it('registra el efecto sobre una máquina existente para impedir su borrado inseguro', async () => {
    const tx = { maquinaria: { update: jest.fn().mockResolvedValue({ id: 12 }) } } as any;
    const captured = await captureImport(tx, 'MANTENIMIENTOS_12', client => client.maquinaria.update({ where: { id: 12 }, data: { horasUso: 800 } }));
    expect(captured.manifest?.modificados).toEqual([{ modelo: 'Maquinaria', id: 12 }]);
  });
  it('un fallo de escritura no produce una captura confirmada', async () => {
    const tx = { animal: { create: jest.fn().mockRejectedValue(new Error('Database failure')) } } as any;
    await expect(captureImport(tx, 'ANIMALES', client => client.animal.create({ data: {} as any }))).rejects.toThrow('Database failure');
  });
  it('solo reconoce módulos registrados, no propiedades del prototipo', () => {
    expect(moduleKey('__proto__')).toBeUndefined();
    expect(moduleKey('constructor')).toBeUndefined();
    expect(moduleKey('MANTENIMIENTOS_12')).toBe('MANTENIMIENTOS');
  });
});
