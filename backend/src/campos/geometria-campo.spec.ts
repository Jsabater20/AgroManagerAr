import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Prisma } from '@prisma/client';
import { CreateCampoDto, UpdateCampoDto } from './dto/campos.dto';
import { CamposService } from './campos.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlanService } from '../plan/plan.service';
import { MemberAccessService } from '../organizations/member-access.service';
import { ReferidosService } from '../referidos/referidos.service';
import { ActividadesService } from '../actividades/actividades.service';
import { isCampoGeometry, type CampoGeometry } from './campo-geometry';

const polygon: CampoGeometry = {
  type: 'Polygon',
  coordinates: [
    [
      [-60.01, -31.01],
      [-60, -31.01],
      [-60, -31],
      [-60.01, -31],
      [-60.01, -31.01],
    ],
  ],
};

describe('Geometría de campos', () => {
  it('admite un punto en cero, un polígono y varios polígonos', async () => {
    for (const geometria of [
      { type: 'Point', coordinates: [0, 0] },
      polygon,
      {
        type: 'MultiPolygon',
        coordinates: [polygon.type === 'Polygon' ? polygon.coordinates : []],
      },
    ]) {
      const dto = plainToInstance(CreateCampoDto, {
        nombre: 'La Esperanza',
        hectareas: 12,
        geometria,
      });
      expect(
        await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
      ).toHaveLength(0);
    }
  });

  it('rechaza tipos ajenos, coordenadas no finitas, anillos abiertos y polígonos vacíos', async () => {
    const invalid = [
      {
        type: 'LineString',
        coordinates: [
          [0, 0],
          [1, 1],
        ],
      },
      { type: 'Point', coordinates: [181, 0] },
      { type: 'Point', coordinates: [NaN, 0] },
      { type: 'Point', coordinates: [0, 0], extra: '<script>' },
      { type: 'Polygon', coordinates: [] },
      {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
        ],
      },
      {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 1],
            [2, 2],
            [0, 0],
          ],
        ],
      },
    ];
    for (const geometria of invalid) {
      const errors = await validate(
        plainToInstance(CreateCampoDto, {
          nombre: 'Campo',
          hectareas: 10,
          geometria,
        }),
      );
      expect(errors.some((error) => error.property === 'geometria')).toBe(true);
    }
  });

  it('limita los puntos y permite limpiar la geometría en una edición', async () => {
    expect(
      isCampoGeometry({
        type: 'Polygon',
        coordinates: [Array.from({ length: 1001 }, () => [0, 0])],
      }),
    ).toBe(false);
    expect(
      await validate(plainToInstance(UpdateCampoDto, { geometria: null })),
    ).toHaveLength(0);
  });

  function setup() {
    const prisma = {
      campo: {
        create: jest
          .fn<Promise<unknown>, [Prisma.CampoCreateArgs]>()
          .mockResolvedValue({ id: 7, geometria: polygon }),
        findUnique: jest.fn().mockResolvedValue({ id: 7, organizacionId: 2 }),
        update: jest
          .fn<Promise<unknown>, [Prisma.CampoUpdateArgs]>()
          .mockResolvedValue({ id: 7 }),
      },
    };
    const access = {
      requireModule: jest.fn().mockResolvedValue({ esOwner: true }),
      requireCampo: jest.fn().mockResolvedValue({ esOwner: true }),
    };
    const service = new CamposService(
      prisma as unknown as PrismaService,
      { checkCamposLimit: jest.fn() } as unknown as PlanService,
      access as unknown as MemberAccessService,
      { marcarPrimerCampoCreado: jest.fn() } as unknown as ReferidosService,
      {} as ActividadesService,
    );
    return { prisma, access, service };
  }

  it('guarda el contorno con la organización y deriva un punto de referencia', async () => {
    const { prisma, access, service } = setup();
    const result = await service.create(
      { nombre: 'Campo', hectareas: 12, geometria: polygon },
      3,
      2,
    );
    expect(access.requireModule).toHaveBeenCalledWith(3, 2, 'Campos');
    const created = prisma.campo.create.mock.calls[0][0].data;
    expect(created).toMatchObject({
      geometria: polygon,
      organizacionId: 2,
      usuarioId: 3,
    });
    expect(Number.isFinite(created.latitud)).toBe(true);
    expect(Number.isFinite(created.longitud)).toBe(true);
    expect(result).toMatchObject({ id: 7, geometria: polygon });
  });

  it('mantiene las coordenadas ingresadas por la persona y conserva compatibilidad sin contorno', async () => {
    const { prisma, service } = setup();
    await service.create(
      {
        nombre: 'Campo',
        hectareas: 12,
        geometria: polygon,
        latitud: -31,
        longitud: -60,
      },
      3,
      2,
    );
    expect(prisma.campo.create.mock.calls[0][0].data).toMatchObject({
      latitud: -31,
      longitud: -60,
    });
    await service.create({ nombre: 'Campo sin mapa', hectareas: 12 }, 3, 2);
    expect(prisma.campo.create.mock.calls[1][0].data).not.toHaveProperty(
      'geometria',
    );
  });

  it('preserva la geometría al editar otros datos y permite quitarla explícitamente', async () => {
    const { prisma, service } = setup();
    await service.update(7, { nombre: 'Otro nombre' }, 3, 2);
    expect(prisma.campo.update.mock.calls[0][0].data).not.toHaveProperty(
      'geometria',
    );
    await service.update(7, { geometria: null }, 3, 2);
    expect(prisma.campo.update.mock.calls[1][0].data.geometria).toBe(
      Prisma.DbNull,
    );
  });
});
