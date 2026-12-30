import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ImportRequestsService } from '../imports/import-requests.service';
import type { Prisma } from '@prisma/client';
import { MemberAccessService } from '../organizations/member-access.service';
import { PlanService } from '../plan/plan.service';
import { CreateCosechaYerbaDto, CreateCuadroYerbaDto, ImportarCuadrosYerbaDto, ImportarCosechasYerbaDto } from './dto/yerba.dto';

@Injectable()
export class YerbaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly memberAccessService: MemberAccessService,
    private readonly planService: PlanService,
    private readonly importRequests: ImportRequestsService = new ImportRequestsService(prisma),
  ) {}

  async importarCuadros(dto: ImportarCuadrosYerbaDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Cultivos');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'CUADROS_YERBA', dto.idempotencyKey, dto,
      tx => this.importarCuadros({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    if (!dto.cuadros.length) throw new ForbiddenException('No hay cuadros para importar.');
    const keys = dto.cuadros.map((row) => `${row.campoId}|${row.nombre.trim().toLowerCase()}`);
    if (new Set(keys).size !== keys.length) throw new ForbiddenException('La planilla repite cuadros dentro del mismo campo.');
    await this.requireAccess(usuarioId, organizacionId);
    for (const row of dto.cuadros) {
      if (!row.nombre.trim()) throw new ForbiddenException('Hay nombres vacíos en la planilla.');
      await this.validarUbicacion(row.campoId, row.loteId, usuarioId, organizacionId);
    }
    const existentes = await database.cuadroYerba.findMany({ where: { organizacionId }, select: { campoId: true, nombre: true } });
    if (dto.cuadros.some(row => existentes.some(item => item.campoId === row.campoId && item.nombre.trim().toLowerCase() === row.nombre.trim().toLowerCase()))) throw new ForbiddenException('Ya existe un registro con ese nombre en el campo.');
    if (!(await (transaction ? this.planService.isOrgPro(organizacionId, transaction) : this.planService.isOrgPro(organizacionId))) && existentes.length + dto.cuadros.length > this.planService.getLimitesFree().cuadrosYerba) throw new ForbiddenException('La importación supera el límite de tu plan.');
    const resultado = await database.cuadroYerba.createMany({ data: dto.cuadros.map(row => ({ ...row, nombre: row.nombre.trim(), usuarioId, organizacionId })) });
    return { importados: resultado.count };
  }

  async importarCosechas(dto: ImportarCosechasYerbaDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Cultivos');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'COSECHAS_YERBA', dto.idempotencyKey, dto,
      tx => this.importarCosechas({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    if (!dto.cosechas.length) throw new ForbiddenException('No hay cosechas para importar.');
    const keys = dto.cosechas.map((row) => `${row.cuadroId}|${row.fechaCosecha.slice(0, 10)}`);
    if (new Set(keys).size !== keys.length) throw new ForbiddenException('La planilla repite cosechas del mismo cuadro y fecha.');
    const pro = await (transaction ? this.planService.isOrgPro(organizacionId, transaction) : this.planService.isOrgPro(organizacionId));
    for (const parentId of new Set(dto.cosechas.map(row => row.cuadroId))) {
      await this.findOne(parentId, usuarioId, organizacionId);
      const existentes = await database.cosechaYerba.findMany({ where: { cuadroId: parentId }, select: { fechaCosecha: true } });
      const filas = dto.cosechas.filter(row => row.cuadroId === parentId);
      if (filas.some(row => existentes.some(item => item.fechaCosecha.toISOString().slice(0, 10) === new Date(row.fechaCosecha).toISOString().slice(0, 10)))) throw new ForbiddenException('Ya existe una cosecha para ese destino y fecha.');
      if (!pro && existentes.length + filas.length > this.planService.getLimitesFree().cosechasYerbaPorCuadro) throw new ForbiddenException('La importación supera el límite de cosechas de tu plan.');
    }
    for (const row of dto.cosechas) {

    }
    const resultado = await database.cosechaYerba.createMany({ data: dto.cosechas.map(row => ({ ...row, usuarioId, fechaCosecha: new Date(row.fechaCosecha) })) });
    return { importados: resultado.count };
  }

  async findAll(usuarioId: number, organizacionId: number) {
    const acceso = await this.requireAccess(usuarioId, organizacionId);
    return this.prisma.cuadroYerba.findMany({
      where: { organizacionId, ...(acceso.esOwner ? {} : { campo: { AsignacionCampo: { some: { usuarioOrganizacionId: acceso.usuarioOrganizacionId, activo: true } } } }) },
      include: {
        campo: { select: { id: true, nombre: true } },
        lote: { select: { id: true, nombre: true } },
        cosechas: {
          include: { usuario: { select: { id: true, nombre: true, apellido: true } } },
          orderBy: { fechaCosecha: 'desc' },
          take: 30,
        },
      },
      orderBy: [{ activo: 'desc' }, { nombre: 'asc' }],
    });
  }

  async resumen(usuarioId: number, organizacionId: number) {
    const acceso = await this.requireAccess(usuarioId, organizacionId);
    const inicioAnio = new Date(new Date().getFullYear(), 0, 1);
    const whereCuadro = acceso.esOwner ? { organizacionId } : { organizacionId, campo: { AsignacionCampo: { some: { usuarioOrganizacionId: acceso.usuarioOrganizacionId, activo: true } } } };
    const cuadros = await this.prisma.cuadroYerba.findMany({ where: whereCuadro, select: { id: true } });
    const cuadroIds = cuadros.map((cuadro) => cuadro.id);
    const [cosechaAnual, cantidadCosechas] = await Promise.all([
      this.prisma.cosechaYerba.aggregate({ where: { cuadroId: { in: cuadroIds }, fechaCosecha: { gte: inicioAnio } }, _sum: { kgHojaVerde: true, kgCanchada: true } }),
      this.prisma.cosechaYerba.count({ where: { cuadroId: { in: cuadroIds }, fechaCosecha: { gte: inicioAnio } } }),
    ]);
    return { cuadrosActivos: cuadros.length, cosechasAnuales: cantidadCosechas, kgHojaVerde: cosechaAnual._sum.kgHojaVerde ?? 0, kgCanchada: cosechaAnual._sum.kgCanchada ?? 0 };
  }

  async createCuadro(dto: CreateCuadroYerbaDto, usuarioId: number, organizacionId: number) {
    await this.requireAccess(usuarioId, organizacionId);
    await this.validarUbicacion(dto.campoId, dto.loteId, usuarioId, organizacionId);
    await this.planService.checkCuadrosYerbaLimit(organizacionId);
    return this.prisma.cuadroYerba.create({
      data: {
        organizacionId,
        usuarioId,
        campoId: dto.campoId,
        loteId: dto.loteId,
        nombre: dto.nombre.trim(),
        superficieHa: dto.superficieHa,
        edadPlantacion: dto.edadPlantacion,
        observaciones: dto.observaciones?.trim() || null,
      },
      include: {
        campo: { select: { id: true, nombre: true } },
        lote: { select: { id: true, nombre: true } },
        cosechas: {
          include: { usuario: { select: { id: true, nombre: true, apellido: true } } },
        },
      },
    });
  }

  async createCosecha(cuadroId: number, dto: CreateCosechaYerbaDto, usuarioId: number, organizacionId: number) {
    await this.findOne(cuadroId, usuarioId, organizacionId);
    await this.planService.checkCosechasYerbaLimit(organizacionId, cuadroId);
    return this.prisma.cosechaYerba.create({
      data: {
        cuadroId,
        usuarioId,
        fechaCosecha: new Date(dto.fechaCosecha),
        kgHojaVerde: dto.kgHojaVerde,
        kgCanchada: dto.kgCanchada,
        jornales: dto.jornales,
        observaciones: dto.observaciones?.trim() || null,
      },
      include: { usuario: { select: { id: true, nombre: true, apellido: true } } },
    });
  }

  async removeCosecha(id: number, usuarioId: number, organizacionId: number) {
    const acceso = await this.requireAccess(usuarioId, organizacionId);
    const cosecha = await this.prisma.cosechaYerba.findFirst({ where: { id, cuadro: { organizacionId } }, include: { cuadro: { select: { campoId: true } } } });
    if (!cosecha) throw new NotFoundException('Cosecha de yerba no encontrada');
    if (!acceso.esOwner) await this.verificarCampoAsignado(acceso.usuarioOrganizacionId, cosecha.cuadro.campoId);
    if (!acceso.esOwner && cosecha.usuarioId !== usuarioId) throw new ForbiddenException('Solo podés eliminar tus propios registros');
    await this.prisma.cosechaYerba.delete({ where: { id } });
  }

  private async findOne(id: number, usuarioId: number, organizacionId: number) {
    const acceso = await this.requireAccess(usuarioId, organizacionId);
    const cuadro = await this.prisma.cuadroYerba.findFirst({ where: { id, organizacionId }, select: { id: true, campoId: true } });
    if (!cuadro) throw new NotFoundException('Cuadro yerbatero no encontrado');
    if (!acceso.esOwner) await this.verificarCampoAsignado(acceso.usuarioOrganizacionId, cuadro.campoId);
    return cuadro;
  }

  private requireAccess(usuarioId: number, organizacionId: number) { return this.memberAccessService.requireModule(usuarioId, organizacionId, 'Cultivos'); }
  private async validarUbicacion(campoId: number, loteId: number | undefined, usuarioId: number, organizacionId: number) {
    const campo = await this.prisma.campo.findFirst({ where: { id: campoId, organizacionId }, select: { id: true } });
    if (!campo) throw new NotFoundException('Campo no encontrado');
    const acceso = await this.requireAccess(usuarioId, organizacionId);
    if (!acceso.esOwner) await this.verificarCampoAsignado(acceso.usuarioOrganizacionId, campoId);
    if (!loteId) return;
    const lote = await this.prisma.lote.findFirst({ where: { id: loteId, campoId }, select: { id: true } });
    if (!lote) throw new ForbiddenException('El lote no pertenece al campo seleccionado');
  }
  private async verificarCampoAsignado(usuarioOrganizacionId: number | null | undefined, campoId: number) {
    if (!usuarioOrganizacionId) throw new ForbiddenException('No tenes permiso sobre este campo');
    const asignacion = await this.prisma.asignacionCampo.findFirst({ where: { usuarioOrganizacionId, campoId, activo: true }, select: { id: true } });
    if (!asignacion) throw new ForbiddenException('No tenes permiso sobre este campo');
  }
}
