import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SiembrasController } from './siembras.controller';
import { SiembrasService } from './siembras.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';

describe('Rutas de siembras', () => {
  it('GET consulta todas las siembras y POST importar no intercepta la consulta', async () => {
    const rows = [{ id: 30, estado: 'COSECHADA', campaniaId: 41 }, { id: 31, estado: 'EN_CURSO', campaniaId: 41 }];
    const service = { findAll: jest.fn().mockResolvedValue(rows), importar: jest.fn().mockResolvedValue({ importadas: 1 }) };
    const guard = { canActivate: context => { Object.assign(context.switchToHttp().getRequest(), { user: { id: 7 }, organizacionId: 3 }); return true; } };
    const builder = Test.createTestingModule({ controllers: [SiembrasController], providers: [{ provide: SiembrasService, useValue: service }] });
    for (const token of [JwtAuthGuard, DemoGuard, OrganizationGuard]) builder.overrideGuard(token).useValue(guard);
    const app = (await builder.compile()).createNestApplication();
    await app.init();
    try {
      await request(app.getHttpServer()).get('/siembras').expect(200).expect(rows);
      expect(service.findAll).toHaveBeenCalledWith(7, 3);
      expect(service.importar).not.toHaveBeenCalled();
      await request(app.getHttpServer()).post('/siembras/importar').send({ siembras: [{ loteId: 10 }] }).expect(201);
      expect(service.importar).toHaveBeenCalledWith({ siembras: [{ loteId: 10 }] }, 7, 3);
    } finally { await app.close(); }
  });
});
