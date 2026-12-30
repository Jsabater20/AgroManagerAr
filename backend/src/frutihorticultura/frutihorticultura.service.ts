import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ImportRequestsService } from '../imports/import-requests.service';
import type { Prisma } from '@prisma/client';
import { MemberAccessService } from '../organizations/member-access.service';
import { PlanService } from '../plan/plan.service';
import {
  CreateCosechaFrutihorticolaDto,
  CreateCultivoFrutihorticolaDto,
  UpdateCultivoFrutihorticolaDto,
  ImportarCultivosFrutihorticolasDto,
  ImportarCosechasFrutihorticolasDto,
} from './dto/frutihorticultura.dto';

@Injectable()
export class FrutihorticulturaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly memberAccessService: MemberAccessService,
    private readonly planService: PlanService,
    private readonly importRequests: ImportRequestsService = new ImportRequestsService(prisma),
  ) {}

  async importarCultivos(dto: ImportarCultivosFrutihorticolasDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Cultivos');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'CULTIVOS_FRUTI', dto.idempotencyKey, dto,
      tx => this.importarCultivos({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    if (!dto.cultivos.length) throw new BadRequestException('No hay cultivos para importar.');
    const claves = dto.cultivos.map((item) => `${item.campoId}|${item.nombre.trim().toLowerCase()}`);
    if (new Set(claves).size !== claves.length) throw new BadRequestException('La planilla repite cultivos en el mismo campo.');
    await this.requireAccess(usuarioId, organizacionId);
    for (const row of dto.cultivos) {
      if (!row.nombre.trim()) throw new ForbiddenException('Hay nombres vacíos en la planilla.');
      await this.validarUbicacion(row.campoId, row.loteId, usuarioId, organizacionId);
    }
    const existentes = await database.cultivoFrutihorticola.findMany({ where: { organizacionId }, select: { campoId: true, nombre: true } });
    if (dto.cultivos.some(row => existentes.some(item => item.campoId === row.campoId && item.nombre.trim().toLowerCase() === row.nombre.trim().toLowerCase()))) throw new ForbiddenException('Ya existe un registro con ese nombre en el campo.');
    if (!(await (transaction ? this.planService.isOrgPro(organizacionId, transaction) : this.planService.isOrgPro(organizacionId))) && existentes.length + dto.cultivos.length > this.planService.getLimitesFree().cultivosFrutihorticolas) throw new ForbiddenException('La importación supera el límite de tu plan.');
    const resultado = await database.cultivoFrutihorticola.createMany({ data: dto.cultivos.map(row => ({ ...row, nombre: row.nombre.trim(), especie: row.especie.trim(), usuarioId, organizacionId, fechaInicio: new Date(row.fechaInicio), fechaEstimadaCosecha: row.fechaEstimadaCosecha ? new Date(row.fechaEstimadaCosecha) : undefined })) });
    return { importados: resultado.count };
  }

  async importarCosechas(dto: ImportarCosechasFrutihorticolasDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Cultivos');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'COSECHAS_FRUTI', dto.idempotencyKey, dto,
      tx => this.importarCosechas({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    if (!dto.cosechas.length) throw new BadRequestException('No hay cosechas para importar.');
    const claves = dto.cosechas.map((item) => `${item.cultivoId}|${item.fechaCosecha.slice(0, 10)}`);
    if (new Set(claves).size !== claves.length) throw new BadRequestException('La planilla repite cosechas del mismo cultivo y fecha.');
    const pro = await (transaction ? this.planService.isOrgPro(organizacionId, transaction) : this.planService.isOrgPro(organizacionId));
    for (const parentId of new Set(dto.cosechas.map(row => row.cultivoId))) {
      const parent = await this.findOne(parentId, usuarioId, organizacionId);
      const existentes = await database.cosechaFrutihorticola.findMany({ where: { cultivoId: parentId }, select: { fechaCosecha: true } });
      const filas = dto.cosechas.filter(row => row.cultivoId === parentId);
      if (filas.some(row => new Date(row.fechaCosecha) < parent.fechaInicio)) throw new BadRequestException('La cosecha no puede ser anterior al inicio del cultivo.');
      if (filas.some(row => existentes.some(item => item.fechaCosecha.toISOString().slice(0, 10) === new Date(row.fechaCosecha).toISOString().slice(0, 10)))) throw new ForbiddenException('Ya existe una cosecha para ese destino y fecha.');
      if (!pro && existentes.length + filas.length > this.planService.getLimitesFree().cosechasFrutihorticolasPorCultivo) throw new ForbiddenException('La importación supera el límite de cosechas de tu plan.');
    }
    for (const row of dto.cosechas) {
      if ((row.kgPrimera ?? 0) + (row.kgSegunda ?? 0) + (row.kgDescarte ?? 0) <= 0) throw new ForbiddenException('Cada cosecha debe tener una cantidad mayor a cero.');
    }
    const resultado = await database.cosechaFrutihorticola.createMany({ data: dto.cosechas.map(row => ({ ...row, usuarioId, fechaCosecha: new Date(row.fechaCosecha) })) });
    return { importados: resultado.count };
  }

  async findAll(usuarioId: number, organizacionId: number) {
    const acceso = await this.requireAccess(usuarioId, organizacionId);

    return this.prisma.cultivoFrutihorticola.findMany({
      where: {
        organizacionId,
        ...(acceso.esOwner
          ? {}
          : {
              campo: {
                AsignacionCampo: {
                  some: {
                    usuarioOrganizacionId: acceso.usuarioOrganizacionId,
                    activo: true,
                  },
                },
              },
            }),
      },
      include: {
        campo: { select: { id: true, nombre: true } },
        lote: { select: { id: true, nombre: true } },
        cosechas: {
          include: { usuario: { select: { id: true, nombre: true, apellido: true } } },
          orderBy: { fechaCosecha: 'desc' },
        },
      },
      orderBy: [{ estado: 'asc' }, { fechaInicio: 'desc' }],
    });
  }

  async findOne(id: number, usuarioId: number, organizacionId: number) {
    const acceso = await this.requireAccess(usuarioId, organizacionId);
    const cultivo = await this.prisma.cultivoFrutihorticola.findFirst({
      where: { id, organizacionId },
      include: {
        campo: { select: { id: true, nombre: true } },
        lote: { select: { id: true, nombre: true } },
        cosechas: {
          include: { usuario: { select: { id: true, nombre: true, apellido: true } } },
          orderBy: { fechaCosecha: 'desc' },
        },
      },
    });
    if (!cultivo) throw new NotFoundException('Cultivo frutihorticola no encontrado');

    if (!acceso.esOwner) {
      await this.verificarCampoAsignado(
        acceso.usuarioOrganizacionId,
        cultivo.campoId,
      );
    }
    return cultivo;
  }

  async create(
    dto: CreateCultivoFrutihorticolaDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.requireAccess(usuarioId, organizacionId);
    await this.validarUbicacion(
      dto.campoId,
      dto.loteId,
      usuarioId,
      organizacionId,
    );
    await this.planService.checkCultivosFrutihorticolasLimit(organizacionId);

    return this.prisma.cultivoFrutihorticola.create({
      data: {
        organizacionId,
        usuarioId,
        campoId: dto.campoId,
        loteId: dto.loteId,
        nombre: dto.nombre.trim(),
        especie: dto.especie.trim(),
        variedad: dto.variedad?.trim() || null,
        sistema: dto.sistema,
        fechaInicio: new Date(dto.fechaInicio),
        fechaEstimadaCosecha: dto.fechaEstimadaCosecha
          ? new Date(dto.fechaEstimadaCosecha)
          : null,
        superficieM2: dto.superficieM2,
        cantidadPlantas: dto.cantidadPlantas,
        observaciones: dto.observaciones?.trim() || null,
      },
      include: {
        campo: { select: { id: true, nombre: true } },
        lote: { select: { id: true, nombre: true } },
      cosechas: { include: { usuario: { select: { id: true, nombre: true, apellido: true } } } },
      },
    });
  }

  async update(
    id: number,
    dto: UpdateCultivoFrutihorticolaDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.findOne(id, usuarioId, organizacionId);
    return this.prisma.cultivoFrutihorticola.update({
      where: { id },
      data: {
        ...dto,
        nombre: dto.nombre?.trim(),
        especie: dto.especie?.trim(),
        variedad: dto.variedad?.trim(),
        observaciones: dto.observaciones?.trim(),
        fechaInicio: dto.fechaInicio ? new Date(dto.fechaInicio) : undefined,
        fechaEstimadaCosecha: dto.fechaEstimadaCosecha
          ? new Date(dto.fechaEstimadaCosecha)
          : undefined,
      },
      include: {
        campo: { select: { id: true, nombre: true } },
        lote: { select: { id: true, nombre: true } },
        cosechas: {
          include: { usuario: { select: { id: true, nombre: true, apellido: true } } },
          orderBy: { fechaCosecha: 'desc' },
        },
      },
    });
  }

  async addCosecha(
    cultivoId: number,
    dto: CreateCosechaFrutihorticolaDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.findOne(cultivoId, usuarioId, organizacionId);
    await this.planService.checkCosechasFrutihorticolasLimit(
      organizacionId,
      cultivoId,
    );
    const totalKg =
      (dto.kgPrimera ?? 0) + (dto.kgSegunda ?? 0) + (dto.kgDescarte ?? 0);
    if (totalKg <= 0) {
      throw new BadRequestException('Ingresá al menos un kilo de cosecha');
    }

    return this.prisma.cosechaFrutihorticola.create({
      data: {
        cultivoId,
        usuarioId,
        fechaCosecha: new Date(dto.fechaCosecha),
        kgPrimera: dto.kgPrimera ?? 0,
        kgSegunda: dto.kgSegunda ?? 0,
        kgDescarte: dto.kgDescarte ?? 0,
        destino: dto.destino?.trim() || null,
        observaciones: dto.observaciones?.trim() || null,
      },
      include: { usuario: { select: { id: true, nombre: true, apellido: true } } },
    });
  }

  private requireAccess(usuarioId: number, organizacionId: number) {
    return this.memberAccessService.requireModule(
      usuarioId,
      organizacionId,
      'Cultivos',
    );
  }

  private async validarUbicacion(
    campoId: number,
    loteId: number | undefined,
    usuarioId: number,
    organizacionId: number,
  ) {
    const campo = await this.prisma.campo.findFirst({
      where: { id: campoId, organizacionId },
      select: { id: true },
    });
    if (!campo) throw new NotFoundException('Campo no encontrado');

    const acceso = await this.requireAccess(usuarioId, organizacionId);
    if (!acceso.esOwner) {
      await this.verificarCampoAsignado(acceso.usuarioOrganizacionId, campoId);
    }

    if (!loteId) return;
    const lote = await this.prisma.lote.findFirst({
      where: { id: loteId, campoId },
      select: { id: true },
    });
    if (!lote) {
      throw new ForbiddenException('El lote no pertenece al campo seleccionado');
    }
  }

  private async verificarCampoAsignado(
    usuarioOrganizacionId: number | null | undefined,
    campoId: number,
  ) {
    if (!usuarioOrganizacionId) {
      throw new ForbiddenException('No tenes permiso sobre este campo');
    }
    const asignacion = await this.prisma.asignacionCampo.findFirst({
      where: { usuarioOrganizacionId, campoId, activo: true },
      select: { id: true },
    });
    if (!asignacion) {
      throw new ForbiddenException('No tenes permiso sobre este campo');
    }
  }
}
