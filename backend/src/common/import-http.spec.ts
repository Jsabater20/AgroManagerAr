import { ExecutionContext, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { TareasController } from '../tareas/tareas.controller';
import { TareasService } from '../tareas/tareas.service';
import { FinanzasController } from '../finanzas/finanzas.controller';
import { FinanzasService } from '../finanzas/finanzas.service';
import { YerbaController } from '../yerba/yerba.controller';
import { YerbaService } from '../yerba/yerba.service';
import { FrutihorticulturaController } from '../frutihorticultura/frutihorticultura.controller';
import { FrutihorticulturaService } from '../frutihorticultura/frutihorticultura.service';

describe('Contrato HTTP de importación', () => {
  let app: INestApplication;
  const tareas = { importar: jest.fn() };
  const finanzas = { importar: jest.fn() };
  const yerba = { importarCosechas: jest.fn() };
  const fruti = { importarCosechas: jest.fn() };
  const mockGuard = { canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    req.user = { id: 7 }; req.organizacionId = 3;
    return true;
  } };
  beforeAll(async () => {
    const builder = Test.createTestingModule({
      controllers: [TareasController, FinanzasController, YerbaController, FrutihorticulturaController],
      providers: [
        { provide: TareasService, useValue: tareas }, { provide: FinanzasService, useValue: finanzas },
        { provide: YerbaService, useValue: yerba }, { provide: FrutihorticulturaService, useValue: fruti },
      ],
    });
    for (const guard of [JwtAuthGuard, DemoGuard, OrganizationGuard]) builder.overrideGuard(guard).useValue(mockGuard);
    const module = await builder.compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    app.setGlobalPrefix('api');
    await app.init();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    for (const service of [tareas, finanzas]) service.importar.mockResolvedValue({ importados: 1 });
    for (const service of [yerba, fruti]) service.importarCosechas.mockResolvedValue({ importados: 1 });
  });
  afterAll(async () => { await app?.close(); });
  it('envía usuario y organización al importar tareas', async () => {
    await request(app.getHttpServer()).post('/api/tareas/importar').send({ tareas: [{ titulo: 'Revisar', tipo: 'MANTENIMIENTO', fechaProgramada: '2026-12-01', campoId: 1 }] }).expect(201);
    expect(tareas.importar).toHaveBeenCalledWith(expect.objectContaining({ tareas: expect.any(Array) }), 7, 3);
  });
  it('no permite escribir estado o IDs ajenos al DTO', async () => {
    await request(app.getHttpServer()).post('/api/tareas/importar').send({ tareas: [{ titulo: 'Revisar', tipo: 'MANTENIMIENTO', fechaProgramada: '2026-12-01', estado: 'COMPLETADA', usuarioId: 99 }] }).expect(400);
    expect(tareas.importar).not.toHaveBeenCalled();
  });
  it('Finanzas recibe argumentos en el orden esperado', async () => {
    await request(app.getHttpServer()).post('/api/finanzas/importar').send({ movimientos: [{ tipo: 'EGRESO', concepto: 'Gasoil', monto: 1200, fecha: '2026-12-01', categoria: 'COMBUSTIBLE' }] }).expect(201);
    expect(finanzas.importar).toHaveBeenCalledWith(7, 3, expect.objectContaining({ movimientos: expect.any(Array) }));
  });
  it('rechaza más de 500 filas antes de llamar al servicio', async () => {
    await request(app.getHttpServer()).post('/api/finanzas/importar').send({ movimientos: Array.from({ length: 501 }, () => ({ tipo: 'EGRESO', concepto: 'Gasoil', monto: 1200, fecha: '2026-12-01', categoria: 'COMBUSTIBLE' })) }).expect(400);
    expect(finanzas.importar).not.toHaveBeenCalled();
  });
  it('conserva cultivoId al validar cosechas frutihortícolas', async () => {
    await request(app.getHttpServer()).post('/api/frutihorticultura/cosechas/importar').send({ cosechas: [{ cultivoId: 12, fechaCosecha: '2026-12-01', kgPrimera: 20 }] }).expect(201);
    expect(fruti.importarCosechas.mock.calls[0][0].cosechas[0].cultivoId).toBe(12);
  });
  it('conserva cuadroId al validar cosechas de yerba', async () => {
    await request(app.getHttpServer()).post('/api/yerba/cosechas/importar').send({ cosechas: [{ cuadroId: 13, fechaCosecha: '2026-12-01', kgHojaVerde: 100 }] }).expect(201);
    expect(yerba.importarCosechas.mock.calls[0][0].cosechas[0].cuadroId).toBe(13);
  });
  it('rechaza destino de cosecha inexistente en el payload', async () => {
    await request(app.getHttpServer()).post('/api/yerba/cosechas/importar').send({ cosechas: [{ fechaCosecha: '2026-12-01', kgHojaVerde: 100 }] }).expect(400);
    expect(yerba.importarCosechas).not.toHaveBeenCalled();
  });
});
