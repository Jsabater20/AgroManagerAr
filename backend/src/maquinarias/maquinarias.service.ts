import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Maquinaria as MaquinariaModel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '@prisma/client';
import { ImportRequestsService } from '../imports/import-requests.service';
import { PlanService } from '../plan/plan.service';
import { IMPORT_TRANSACTION_OPTIONS } from '../common/import-options';
import { MemberAccessService } from '../organizations/member-access.service';
import {
  CreateGastoDto,
  CreateMaquinariaDto,
  CreateMantenimientoDto,
  ImportarMaquinariasDto,
  ImportarMantenimientosDto,
  ImportarGastosMaquinariaDto,
  UpdateMaquinariaDto,
} from './dto/maquinarias.dto';

@Injectable()
export class MaquinariasService {
  constructor(
    private prisma: PrismaService,
    private memberAccessService: MemberAccessService,
    private readonly importRequests: ImportRequestsService = new ImportRequestsService(prisma),
    private readonly planService: PlanService = new PlanService(prisma),
  ) {}

  async importarMantenimientos(id: number, usuarioId: number, organizacionId: number, dto: ImportarMantenimientosDto, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Maquinarias');
    await this.findOne(id, usuarioId, organizacionId);
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'MANTENIMIENTOS_' + id, dto.idempotencyKey, dto,
      tx => this.importarMantenimientos(id, usuarioId, organizacionId, { ...dto, idempotencyKey: undefined }, tx));
    const database = transaction ?? this.prisma;
    const maquina = await this.findOne(id, usuarioId, organizacionId);
    if (!dto.mantenimientos.length || dto.mantenimientos.length > 500) throw new ForbiddenException('Importá entre 1 y 500 mantenimientos.');
    const key = (row: { tipo: string; fecha: string | Date; descripcion?: string | null; costo?: number | null }) =>
      [row.tipo, new Date(row.fecha).toISOString().slice(0,10), row.descripcion?.trim().toLowerCase() ?? '', row.costo ?? ''].join('|');
    const keys = dto.mantenimientos.map(key);
    if (new Set(keys).size !== keys.length) throw new ForbiddenException('La planilla contiene mantenimientos repetidos.');
    for (const row of dto.mantenimientos) {
      if (row.horasUso !== undefined && row.horasUso < 0) throw new ForbiddenException('Las horas de uso no pueden ser negativas.');
      if (row.proximoMantenimiento && new Date(row.proximoMantenimiento) < new Date(row.fecha)) throw new ForbiddenException('El próximo mantenimiento no puede ser anterior al registrado.');
    }
    const known = new Set(maquina.mantenimientos.map(key));
    if (keys.some(item => known.has(item))) throw new ForbiddenException('Ya existe uno de esos mantenimientos.');
    const write = async (tx: Prisma.TransactionClient) => {
      const result = await tx.mantenimientoMaquinaria.createMany({ data: dto.mantenimientos.map(row => ({
        ...row, maquinariaId: id, fecha: new Date(row.fecha),
        proximoMantenimiento: row.proximoMantenimiento ? new Date(row.proximoMantenimiento) : undefined,
      })) });
      const maxHoras = Math.max(maquina.horasUso ?? 0, ...dto.mantenimientos.map(row => row.horasUso ?? 0));
      if (maxHoras > (maquina.horasUso ?? 0)) await tx.maquinaria.update({ where: { id }, data: { horasUso: maxHoras } });
      return { importados: result.count };
    };
    return transaction ? write(transaction) : this.prisma.$transaction(write, IMPORT_TRANSACTION_OPTIONS);
  }

  async importarGastos(id: number, usuarioId: number, organizacionId: number, dto: ImportarGastosMaquinariaDto, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Maquinarias');
    await this.findOne(id, usuarioId, organizacionId);
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'GASTOS_MAQUINARIA_' + id, dto.idempotencyKey, dto,
      tx => this.importarGastos(id, usuarioId, organizacionId, { ...dto, idempotencyKey: undefined }, tx));
    const database = transaction ?? this.prisma;
    const maquina = await this.findOne(id, usuarioId, organizacionId);
    if (!dto.gastos.length || dto.gastos.length > 500) throw new ForbiddenException('Importá entre 1 y 500 gastos.');
    const key = (row: { tipo: string; fecha: string | Date; descripcion: string; monto: number }) =>
      [row.tipo, new Date(row.fecha).toISOString().slice(0,10), row.descripcion.trim().toLowerCase(), row.monto].join('|');
    if (dto.gastos.some(row => !row.descripcion.trim())) throw new ForbiddenException('Hay descripciones vacías.');
    const keys = dto.gastos.map(key);
    const known = new Set(maquina.gastos.map(key));
    if (new Set(keys).size !== keys.length || keys.some(item => known.has(item))) throw new ForbiddenException('Hay gastos repetidos en la planilla o ya registrados.');
    const result = await database.gastoMaquinaria.createMany({ data: dto.gastos.map(row => ({
      ...row, descripcion: row.descripcion.trim(), maquinariaId: id, fecha: new Date(row.fecha),
    })) });
    return { importados: result.count };
  }

  async findAll(usuarioId: number, organizacionId: number, usuarioOrganizacionId?: number) {
    await this.memberAccessService.requireModule(
      usuarioId,
      organizacionId,
      'Maquinarias',
    );
    let whereClause: any = { organizacionId };

    // Si viene usuarioOrganizacionId, filtrar por maquinarias asignadas
    if (usuarioOrganizacionId) {
      whereClause = {
        organizacionId,
        // Nota: si no hay AsignacionMaquinaria, solo mostrar al owner
        usuarioId: undefined, // Cambiar lógica si existe junction table
      };
      // Por ahora, retornar vacío si no es owner (no existe junction table de asignaciones)
      // TODO: Crear tabla AsignacionMaquinaria si se necesita reasignar maquinarias
    } else {
      // Owner ve todas las maquinarias de la org
      whereClause = { organizacionId };
    }

    whereClause = { organizacionId };

    return this.prisma.maquinaria.findMany({
      where: whereClause,
      include: {
        campo: { select: { id: true, nombre: true } },
        mantenimientos: {
          orderBy: { fecha: 'desc' },
          take: 1,
        },
        gastos: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: number, usuarioId: number, organizacionId: number) {
    const maquinaria = await this.prisma.maquinaria.findUnique({
      where: { id },
      include: {
        campo: { select: { id: true, nombre: true } },
        mantenimientos: { orderBy: { fecha: 'desc' } },
        gastos: { orderBy: { fecha: 'desc' } },
      },
    });
    if (!maquinaria) throw new NotFoundException('Maquinaria no encontrada');
    if (maquinaria.organizacionId !== organizacionId)
      throw new ForbiddenException('No autorizado');
    await this.memberAccessService.requireModule(
      usuarioId,
      organizacionId,
      'Maquinarias',
    );
    return maquinaria;
  }

  async create(usuarioId: number, organizacionId: number, dto: CreateMaquinariaDto) {
    await this.memberAccessService.requireModule(
      usuarioId,
      organizacionId,
      'Maquinarias',
    );
    return this.prisma.maquinaria.create({
      data: {
        ...dto,
        usuarioId,
        organizacionId,
        seguroVencimiento: dto.seguroVencimiento
          ? new Date(dto.seguroVencimiento)
          : undefined,
        vtvVencimiento: dto.vtvVencimiento
          ? new Date(dto.vtvVencimiento)
          : undefined,
      },
    });
  }

  async importar(usuarioId: number, organizacionId: number, dto: ImportarMaquinariasDto, transaction?: Prisma.TransactionClient) {
    const acceso = await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Maquinarias');
    if(dto.idempotencyKey) return this.importRequests.run(organizacionId,usuarioId,'MAQUINARIAS',dto.idempotencyKey,dto,
      tx=>this.importar(usuarioId,organizacionId,{...dto,idempotencyKey:undefined},tx));
    const database=transaction??this.prisma;
    if(transaction) await this.planService.checkMaquinariasBatchLimit(organizacionId,dto.maquinarias.length,transaction);
    if (!dto.maquinarias.length) throw new NotFoundException('La planilla no contiene maquinarias para importar.');
    for (const item of dto.maquinarias) {
      if (!item.nombre.trim()) throw new ForbiddenException('Hay nombres vacíos.');
      if (item.horasUso !== undefined && item.horasUso < 0) throw new ForbiddenException('Las horas no pueden ser negativas.');
      if (item.campoId) {
        const campo = await database.campo.findFirst({ where: { id: item.campoId, organizacionId }, select: { id: true } });
        if (!campo) throw new ForbiddenException('El campo no pertenece a esta organización.');
        if (!acceso.esOwner) {
          if (!acceso.usuarioOrganizacionId) throw new ForbiddenException();
          const assignment = await database.asignacionCampo.findFirst({ where: { campoId: item.campoId, usuarioOrganizacionId: acceso.usuarioOrganizacionId, activo: true }, select: { id: true } });
          if (!assignment) throw new ForbiddenException('No tenés acceso al campo.');
        }
      }
    }
    const nombres = dto.maquinarias.map((item) => item.nombre.trim().toLocaleLowerCase());
    if (new Set(nombres).size !== nombres.length && !dto.confirmarCoincidencias) throw new ForbiddenException('La planilla repite nombres de maquinaria.');
    const patentes = dto.maquinarias.map((item) => item.patente?.trim().toLocaleLowerCase()).filter((value): value is string => Boolean(value));
    if (new Set(patentes).size !== patentes.length) throw new ForbiddenException('La planilla repite patentes.');
    const existentes = await database.maquinaria.findMany({ where: { organizacionId }, select: { nombre: true, patente: true } });
    const nombresExistentes = new Set(existentes.map((item) => item.nombre.trim().toLocaleLowerCase()));
    const patentesExistentes = new Set(existentes.map((item) => item.patente?.trim().toLocaleLowerCase()).filter((value): value is string => Boolean(value)));
    if ((!dto.confirmarCoincidencias && nombres.some((nombre) => nombresExistentes.has(nombre))) || patentes.some((patente) => patentesExistentes.has(patente))) {
      throw new ForbiddenException('Ya existe una maquinaria con ese nombre o patente en la organización.');
    }
    const write = async (tx: Prisma.TransactionClient) => {
      const creadas: MaquinariaModel[] = [];
      for (const item of dto.maquinarias) {
        creadas.push(await tx.maquinaria.create({ data: {
          usuarioId,
          organizacionId,
          nombre: item.nombre.trim(),
          tipo: item.tipo,
          marca: item.marca?.trim() || null,
          modelo: item.modelo?.trim() || null,
          anio: item.anio,
          patente: item.patente?.trim() || null,
          estado: item.estado,
          horasUso: item.horasUso,
          seguroVencimiento: item.seguroVencimiento ? new Date(item.seguroVencimiento) : undefined,
          vtvVencimiento: item.vtvVencimiento ? new Date(item.vtvVencimiento) : undefined,
          observaciones: item.observaciones?.trim() || null,
          campoId: item.campoId,
        } }));
      }
      return { importados: creadas.length, maquinarias: creadas };
    };
    return transaction ? write(transaction) : this.prisma.$transaction(write,IMPORT_TRANSACTION_OPTIONS);
  }

  async update(
    id: number,
    usuarioId: number,
    organizacionId: number,
    dto: UpdateMaquinariaDto,
  ) {
    await this.findOne(id, usuarioId, organizacionId);
    return this.prisma.maquinaria.update({
      where: { id },
      data: {
        ...dto,
        seguroVencimiento: dto.seguroVencimiento
          ? new Date(dto.seguroVencimiento)
          : undefined,
        vtvVencimiento: dto.vtvVencimiento
          ? new Date(dto.vtvVencimiento)
          : undefined,
      },
    });
  }

  async remove(id: number, usuarioId: number, organizacionId: number) {
    await this.findOne(id, usuarioId, organizacionId);
    return this.prisma.maquinaria.delete({ where: { id } });
  }

  // ── Mantenimientos ────────────────────────────────────────────────────────

  async addMantenimiento(
    maquinariaId: number,
    usuarioId: number,
    organizacionId: number,
    dto: CreateMantenimientoDto,
  ) {
    await this.findOne(maquinariaId, usuarioId, organizacionId);
    const mantenimiento = await this.prisma.mantenimientoMaquinaria.create({
      data: {
        ...dto,
        maquinariaId,
        fecha: new Date(dto.fecha),
        proximoMantenimiento: dto.proximoMantenimiento
          ? new Date(dto.proximoMantenimiento)
          : undefined,
      },
    });
    // Actualizar horasUso en la maquinaria si se informaron
    if (dto.horasUso !== undefined) {
      await this.prisma.maquinaria.update({
        where: { id: maquinariaId },
        data: { horasUso: dto.horasUso },
      });
    }
    return mantenimiento;
  }

  async removeMantenimiento(
    maquinariaId: number,
    mantenimientoId: number,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.findOne(maquinariaId, usuarioId, organizacionId);
    const m = await this.prisma.mantenimientoMaquinaria.findUnique({
      where: { id: mantenimientoId },
    });
    if (!m || m.maquinariaId !== maquinariaId)
      throw new NotFoundException('Mantenimiento no encontrado');
    return this.prisma.mantenimientoMaquinaria.delete({
      where: { id: mantenimientoId },
    });
  }

  // ── Gastos ────────────────────────────────────────────────────────────────

  async addGasto(
    maquinariaId: number,
    usuarioId: number,
    organizacionId: number,
    dto: CreateGastoDto,
  ) {
    await this.findOne(maquinariaId, usuarioId, organizacionId);
    return this.prisma.gastoMaquinaria.create({
      data: {
        ...dto,
        maquinariaId,
        fecha: new Date(dto.fecha),
      },
    });
  }

  async removeGasto(
    maquinariaId: number,
    gastoId: number,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.findOne(maquinariaId, usuarioId, organizacionId);
    const g = await this.prisma.gastoMaquinaria.findUnique({
      where: { id: gastoId },
    });
    if (!g || g.maquinariaId !== maquinariaId)
      throw new NotFoundException('Gasto no encontrado');
    return this.prisma.gastoMaquinaria.delete({ where: { id: gastoId } });
  }
}
