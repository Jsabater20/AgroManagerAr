import { ExecutionContext, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ImportRelationsController } from './import-relations.controller';
import { ImportRequestsService } from './import-requests.service';
import { CamposService } from '../campos/campos.service';
import { GanadoService } from '../ganado/ganado.service';
import { MemberAccessService } from '../organizations/member-access.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';

describe('Relaciones confirmadas del asistente', () => {
  let app: INestApplication;
  const requests = { run: jest.fn() };
  const campos = { create: jest.fn(), addLote: jest.fn(), despuesDeCrearCampo: jest.fn() };
  const ganado = { crearLote: jest.fn() };
  const access = { requireModule: jest.fn() };
  const tx = {
    campo: { findFirst: jest.fn() }, lote: { findFirst: jest.fn() }, loteGanadero: { findFirst: jest.fn() },
  };
  const key = 'd96a4c82-22b1-4f03-a0df-27fc6b3a2780';
  const field = { idempotencyKey: key, tipo: 'CAMPO', campo: { nombre: 'Los Patitos', hectareas: 10 } };
  const guard = { canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    req.user = { id: 7 }; req.organizacionId = 3; return true;
  } };

  beforeAll(async () => {
    const builder = Test.createTestingModule({ controllers: [ImportRelationsController], providers: [
      { provide: ImportRequestsService, useValue: requests }, { provide: CamposService, useValue: campos },
      { provide: GanadoService, useValue: ganado }, { provide: MemberAccessService, useValue: access },
    ] });
    for (const token of [JwtAuthGuard, DemoGuard, OrganizationGuard]) builder.overrideGuard(token).useValue(guard);
    app = (await builder.compile()).createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    access.requireModule.mockResolvedValue({ esOwner: true });
    requests.run.mockImplementation((org, user, module, key, dto, execute) => execute(tx));
    for (const model of Object.values(tx)) model.findFirst.mockResolvedValue(null);
    campos.create.mockResolvedValue({ id: 12, nombre: 'Los Patitos' });
    campos.addLote.mockResolvedValue({ id: 13, nombre: 'Norte' });
    ganado.crearLote.mockResolvedValue({ id: 14, nombre: 'Rodeo' });
    campos.despuesDeCrearCampo.mockResolvedValue(undefined);
  });
  afterAll(async () => { await app?.close(); });

  it('crea con contexto y transacción del asistente, manteniendo el efecto de referidos', async () => {
    const result = await request(app.getHttpServer()).post('/importaciones/relaciones').send(field).expect(201);
    expect(result.body).toEqual({ id: 12, nombre: 'Los Patitos', tipo: 'CAMPO' });
    expect(requests.run).toHaveBeenCalledWith(3, 7, 'RELACION_CAMPO', key, expect.any(Object), expect.any(Function));
    expect(campos.create).toHaveBeenCalledWith(expect.objectContaining(field.campo), 7, 3, tx);
    expect(campos.despuesDeCrearCampo).toHaveBeenCalledWith(7);
  });
  it('no permite crear relaciones a miembros que no sean owner', async () => {
    access.requireModule.mockResolvedValue({ esOwner: false });
    await request(app.getHttpServer()).post('/importaciones/relaciones').send(field).expect(403);
    expect(requests.run).not.toHaveBeenCalled();
  });
  it.each([
    { ...field, idempotencyKey: 'invalid' },
    { ...field, campo: { nombre: 'Los Patitos' } },
    { ...field, campo: { nombre: 'Los Patitos', hectareas: 0 } },
    { ...field, campo: { nombre: 'Los Patitos', hectareas: 10, organizacionId: 99 } },
    { ...field, lote: { nombre: 'Norte', hectareas: 2 } },
    { ...field, campoId: 5 },
    { idempotencyKey: key, tipo: 'LOTE', lote: { nombre: 'Norte', hectareas: 2 } },
    { idempotencyKey: key, tipo: 'LOTE_GANADERO', loteGanadero: { nombre: 'Rodeo', sistema: 'FEEDLOT', cantidadInicial: 3 } },
  ])('rechaza datos incompletos, ajenos o incompatibles', async payload => {
    await request(app.getHttpServer()).post('/importaciones/relaciones').send(payload).expect(400);
    expect(campos.create).not.toHaveBeenCalled();
    expect(ganado.crearLote).not.toHaveBeenCalled();
  });
  it('pide vincular el campo existente, no lo duplica', async () => {
    tx.campo.findFirst.mockResolvedValue({ id: 5 });
    await request(app.getHttpServer()).post('/importaciones/relaciones').send(field).expect(400);
    expect(campos.create).not.toHaveBeenCalled();
  });
  it('rechaza un campo de otra organización al crear un lote', async () => {
    await request(app.getHttpServer()).post('/importaciones/relaciones').send({ idempotencyKey: key, tipo: 'LOTE', campoId: 99, lote: { nombre: 'Norte', hectareas: 2 } }).expect(403);
    expect(campos.addLote).not.toHaveBeenCalled();
  });
  it('crea un lote ganadero solo con datos explícitos', async () => {
    const loteGanadero = { nombre: 'Rodeo', sistema: 'FEEDLOT', cantidadInicial: 3, fechaIngreso: '2026-12-30' };
    await request(app.getHttpServer()).post('/importaciones/relaciones').send({ idempotencyKey: key, tipo: 'LOTE_GANADERO', loteGanadero }).expect(201);
    expect(access.requireModule).toHaveBeenCalledWith(7, 3, 'Ganadería');
    expect(ganado.crearLote).toHaveBeenCalledWith(expect.objectContaining(loteGanadero), 7, 3, tx);
  });
});
