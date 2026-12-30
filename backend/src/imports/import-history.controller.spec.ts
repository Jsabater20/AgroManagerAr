import { ExecutionContext, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { of } from 'rxjs';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { ImportHistoryController } from './import-history.controller';
import { ImportHistoryService } from './import-history.service';
import { AuditInterceptor } from '../audit/interceptors/audit.interceptor';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ImportarAnimalesDto } from '../ganado/dto/ganado.dto';
import { ImportarMaquinariasDto } from '../maquinarias/dto/maquinarias.dto';
import { ImportarOrdenesDto } from '../tambo/dto/tambo.dto';

describe('Contrato HTTP del historial', () => {
  let app: INestApplication;
  const id = '8b1d4539-e548-481f-b0c5-583712f2c268';
  const history = { list: jest.fn(), detail: jest.fn(), preview: jest.fn(), reverse: jest.fn() };
  const guard = { canActivate(context: ExecutionContext) { const req = context.switchToHttp().getRequest(); req.user = { id: 7 }; req.organizacionId = 3; return true; } };
  beforeAll(async () => {
    const builder = Test.createTestingModule({ controllers: [ImportHistoryController], providers: [{ provide: ImportHistoryService, useValue: history }] });
    for (const token of [JwtAuthGuard, DemoGuard, OrganizationGuard]) builder.overrideGuard(token).useValue(guard);
    app = (await builder.compile()).createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
  });
  afterAll(async () => { await app?.close(); });
  beforeEach(() => { jest.clearAllMocks(); history.list.mockResolvedValue({ items: [] }); history.preview.mockResolvedValue({ permitido: true }); history.reverse.mockResolvedValue({ id }); });
  it('pagina con contexto del servidor, no del cliente', async () => {
    await request(app.getHttpServer()).get('/importaciones/historial?pagina=2&modulo=ANIMALES').expect(200);
    expect(history.list).toHaveBeenCalledWith(7, 3, 2, 'ANIMALES');
  });
  it.each(['pagina=0', 'pagina=-1', 'pagina=1.5', 'pagina=100001', 'modulo=NO_EXISTE', 'organizacionId=99'])('rechaza filtro inválido %s', async query => {
    await request(app.getHttpServer()).get('/importaciones/historial?' + query).expect(400);
    expect(history.list).not.toHaveBeenCalled();
  });
  it('revisar es una operación de lectura', async () => {
    await request(app.getHttpServer()).get('/importaciones/historial/' + id + '/revision').expect(200);
    expect(history.preview).toHaveBeenCalledWith(id, 7, 3);
    expect(history.reverse).not.toHaveBeenCalled();
  });
  it.each([
    { confirmarId: id, token: 'invalid', motivo: 'Error de carga' },
    { confirmarId: 'invalid', token: 'a'.repeat(64), motivo: 'Error de carga' },
    { confirmarId: id, token: 'a'.repeat(64), motivo: '     ' },
    { confirmarId: id, token: 'a'.repeat(64), motivo: 'Error', organizacionId: 99 },
    { confirmarId: id, token: 'a'.repeat(64), motivo: 'a'.repeat(501) },
  ])('exige confirmación y motivo válidos sin aceptar campos ajenos', async body => {
    await request(app.getHttpServer()).post('/importaciones/historial/' + id + '/revertir').send(body).expect(400);
    expect(history.reverse).not.toHaveBeenCalled();
  });
  it('transmite la confirmación válida al servicio', async () => {
    const body = { confirmarId: id, token: 'a'.repeat(64), motivo: 'Planilla equivocada' };
    await request(app.getHttpServer()).post('/importaciones/historial/' + id + '/revertir').send(body).expect(201);
    expect(history.reverse).toHaveBeenCalledWith(id, 7, 3, expect.objectContaining(body));
  });
  it('rechaza un ID no UUID antes de buscar registros', async () => {
    await request(app.getHttpServer()).get('/importaciones/historial/1').expect(400);
    expect(history.detail).not.toHaveBeenCalled();
  });
});

it.each([ImportarAnimalesDto, ImportarMaquinariasDto, ImportarOrdenesDto])('%p valida metadatos de origen sin aceptar contenido arbitrario', async constructor => {
  const origin = { archivo: 'animales.xlsx', hoja: 'Datos', filasLeidas: 10, filasExcluidas: 1 };
  const errors = await validate(plainToInstance(constructor, { origenImportacion: origin }), { whitelist: true, forbidNonWhitelisted: true });
  expect(errors.some(error => error.property === 'origenImportacion')).toBe(false);
  const invalid = await validate(plainToInstance(constructor, { origenImportacion: { ...origin, filasLeidas: 501, archivo: 'a'.repeat(241), datos: 'No se guarda el archivo' } }), { whitelist: true, forbidNonWhitelisted: true });
  expect(invalid.some(error => error.property === 'origenImportacion')).toBe(true);
});

it('la auditoría conserva el UUID de la importación sin escribirlo en una columna entera', async () => {
  const audit = { registrar: jest.fn().mockResolvedValue(undefined), extraerMetadatos: () => ({}) };
  const reflector = { get: () => ({ accion: 'revertir_importacion', entidad: 'Importacion' }) };
  const interceptor = new AuditInterceptor(reflector as any, audit as any);
  const context = { getHandler: () => null, switchToHttp: () => ({ getRequest: () => ({ user: { id: 7 }, organizacionId: 3 }) }) } as any;
  const response = { id: '8b1d4539-e548-481f-b0c5-583712f2c268', eliminados: 1 };
  interceptor.intercept(context, { handle: () => of(response) }).subscribe();
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(audit.registrar).toHaveBeenCalledWith(expect.objectContaining({ entidadId: null, cambios: response }));
});
