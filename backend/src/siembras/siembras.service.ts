import {
  ConflictException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import type { AplicacionInsumo as AplicacionInsumoModel, Cosecha as CosechaModel, Siembra as SiembraModel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ImportRequestsService } from '../imports/import-requests.service';
import type { Prisma } from '@prisma/client';
import { IMPORT_TRANSACTION_OPTIONS } from '../common/import-options';
import { PlanService } from '../plan/plan.service';
import { MemberAccessService } from '../organizations/member-access.service';
import {
  CreateSiembraDto,
  UpdateSiembraDto,
  CreateCosechaDto,
  CreateAplicacionDto,
  ImportarSiembrasDto,
  ImportarCosechasDto,
  ImportarAplicacionesDto,
} from './dto/siembras.dto';

@Injectable()
export class SiembrasService {
  constructor(
    private prisma: PrismaService,
    private planService: PlanService,
    private memberAccessService: MemberAccessService,
    private readonly importRequests: ImportRequestsService = new ImportRequestsService(prisma),
  ) {}

  async findAll(usuarioId: number, organizacionId: number) {
    const acceso = await this.memberAccessService.requireModule(
      usuarioId,
      organizacionId,
      'Siembras',
    );
    return this.prisma.siembra.findMany({
      where: {
        lote: {
          campo: acceso.esOwner
            ? { organizacionId }
            : {
                organizacionId,
                AsignacionCampo: {
                  some: {
                    usuarioOrganizacionId: acceso.usuarioOrganizacionId,
                    activo: true,
                  },
                },
              },
        },
      },
      include: {
        lote: { include: { campo: true } },
        tipoCultivo: true,
        campania: { select: { id: true, nombre: true } },
        cosechas: {
          include: { registradaPor: { select: { id: true, nombre: true, apellido: true } } },
          orderBy: { fechaCosecha: 'desc' },
        },
        aplicaciones: {
          include: {
            insumo: true,
            registradaPor: { select: { id: true, nombre: true, apellido: true } },
          },
          orderBy: { fecha: 'desc' },
        },
      },
      orderBy: { fechaSiembra: 'desc' },
    });
  }

  async importar(dto: ImportarSiembrasDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Siembras');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'SIEMBRAS', dto.idempotencyKey, dto,
      tx => this.importar({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    if (!dto.siembras.length) throw new ConflictException('No hay siembras para importar.');
    const acceso = await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Siembras');
    await (transaction ? this.planService.checkSiembrasBatchLimit(organizacionId, dto.siembras.length, transaction) : this.planService.checkSiembrasBatchLimit(organizacionId, dto.siembras.length));
    const lotesIds = [...new Set(dto.siembras.map((item) => item.loteId))];
    const lotes = await database.lote.findMany({
      where: { id: { in: lotesIds }, campo: acceso.esOwner ? { organizacionId } : { organizacionId, AsignacionCampo: { some: { usuarioOrganizacionId: acceso.usuarioOrganizacionId, activo: true } } } },
      select: { id: true },
    });
    if (lotes.length !== lotesIds.length) throw new ForbiddenException('Hay lotes inexistentes o fuera de tu acceso.');
    const cultivosIds = [...new Set(dto.siembras.map((item) => item.tipoCultivoId))];
    const cultivos = await database.tipoCultivo.findMany({ where: { id: { in: cultivosIds } }, select: { id: true } });
    if (cultivos.length !== cultivosIds.length) throw new ConflictException('Hay tipos de cultivo que no existen. Elegí un cultivo disponible antes de importar.');
    const campaniaIds = [...new Set(dto.siembras.map((item) => item.campaniaId).filter((id): id is number => Boolean(id)))];
    const campanias = campaniaIds.length ? await database.campania.findMany({ where: { id: { in: campaniaIds }, organizacionId }, select: { id: true, fechaInicio: true, fechaFin: true } }) : [];
    if (campanias.length !== campaniaIds.length) throw new ConflictException('Hay campañas inexistentes o de otra organización.');
    const lotesDuplicados = new Set<number>();
    for (const item of dto.siembras) {
      if (lotesDuplicados.has(item.loteId)) throw new ConflictException('La planilla contiene más de una siembra por lote. Revisá las filas.');
      lotesDuplicados.add(item.loteId);
      if (await database.siembra.findFirst({ where: { loteId: item.loteId, estado: 'EN_CURSO' }, select: { id: true } })) throw new ConflictException(`El lote ${item.loteId} ya tiene una siembra en curso.`);
      if (item.campaniaId) {
        const campaign = campanias.find((entry) => entry.id === item.campaniaId)!;
        const date = new Date(item.fechaSiembra);
        if (date < campaign.fechaInicio || (campaign.fechaFin && date > campaign.fechaFin)) throw new ConflictException('La fecha de siembra debe estar dentro del período de la campaña.');
      }
    }
    const write = async (tx: Prisma.TransactionClient) => {
      const created: SiembraModel[] = [];
      for (const item of dto.siembras) created.push(await tx.siembra.create({ data: {
        loteId: item.loteId, tipoCultivoId: item.tipoCultivoId, usuarioId,
        fechaSiembra: new Date(item.fechaSiembra), densidad: item.densidad,
        observaciones: item.observaciones?.trim() || null, campaniaId: item.campaniaId,
      } }));
      return { importadas: created.length, siembras: created };
    };
    return transaction ? write(transaction) : this.prisma.$transaction(write, IMPORT_TRANSACTION_OPTIONS);
  }

  async listAvailableLotes(usuarioId: number, organizacionId: number) {
    const acceso = await this.memberAccessService.requireModule(
      usuarioId,
      organizacionId,
      'Siembras',
    );
    const lotes = await this.prisma.lote.findMany({
      where: {
        campo: acceso.esOwner
          ? { organizacionId }
          : {
              organizacionId,
              AsignacionCampo: {
                some: {
                  usuarioOrganizacionId: acceso.usuarioOrganizacionId,
                  activo: true,
                },
              },
            },
      },
      select: {
        id: true,
        nombre: true,
        hectareas: true,
        campo: { select: { nombre: true } },
      },
      orderBy: [{ campo: { nombre: 'asc' } }, { nombre: 'asc' }],
    });

    return lotes.map((lote) => ({
      id: lote.id,
      nombre: lote.nombre,
      descripcion: `${lote.campo.nombre} · ${lote.hectareas} ha`,
    }));
  }

  private async validarCampania(
    campaniaId: number,
    organizacionId: number,
    fechaSiembra: Date,
  ) {
    const campania = await this.prisma.campania.findFirst({
      where: { id: campaniaId, organizacionId },
      select: { id: true, fechaInicio: true, fechaFin: true },
    });
    if (!campania) throw new NotFoundException('Campania no encontrada');

    if (fechaSiembra < campania.fechaInicio || (campania.fechaFin && fechaSiembra > campania.fechaFin)) {
      throw new ConflictException('La fecha de siembra debe estar dentro del periodo de la campania');
    }
  }

  async findOne(id: number, usuarioId: number, organizacionId: number) {
    const siembra = await this.prisma.siembra.findUnique({
      where: { id },
      include: {
        lote: { include: { campo: true } },
        tipoCultivo: true,
        campania: { select: { id: true, nombre: true } },
        cosechas: {
          include: { registradaPor: { select: { id: true, nombre: true, apellido: true } } },
          orderBy: { fechaCosecha: 'desc' },
        },
        aplicaciones: {
          include: {
            insumo: true,
            registradaPor: { select: { id: true, nombre: true, apellido: true } },
          },
          orderBy: { fecha: 'desc' },
        },
      },
    });
    if (!siembra) throw new NotFoundException('Siembra no encontrada');
    if (siembra.lote.campo.organizacionId !== organizacionId)
      throw new ForbiddenException();
    const acceso = await this.memberAccessService.requireModule(
      usuarioId,
      organizacionId,
      'Siembras',
    );
    if (!acceso.esOwner) {
      const asignacion = await this.prisma.asignacionCampo.findFirst({
        where: {
          usuarioOrganizacionId: acceso.usuarioOrganizacionId,
          campoId: siembra.lote.campo.id,
          activo: true,
        },
      });
      if (!asignacion) throw new ForbiddenException();
    }
    return siembra;
  }

  async create(
    dto: CreateSiembraDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    // Verificar que el lote pertenece al usuario y organización
    const acceso = await this.memberAccessService.requireModule(
      usuarioId,
      organizacionId,
      'Siembras',
    );
    const lote = await this.prisma.lote.findUnique({
      where: { id: dto.loteId },
      include: { campo: true },
    });
    if (!lote) throw new NotFoundException('Lote no encontrado');
    if (lote.campo.organizacionId !== organizacionId)
      throw new ForbiddenException();
    if (!acceso.esOwner) {
      const asignacion = await this.prisma.asignacionCampo.findFirst({
        where: {
          usuarioOrganizacionId: acceso.usuarioOrganizacionId,
          campoId: lote.campoId,
          activo: true,
        },
      });
      if (!asignacion) throw new ForbiddenException();
    }

    await this.planService.checkSiembrasLimit(organizacionId);

    const fechaSiembra = new Date(dto.fechaSiembra);
    const siembraActiva = await this.prisma.siembra.findFirst({
      where: { loteId: dto.loteId, estado: 'EN_CURSO' },
      select: { id: true },
    });
    if (siembraActiva) {
      throw new ConflictException('Este lote ya tiene una siembra en curso. Finalizala o marcalo como perdida antes de registrar otra.');
    }
    if (dto.campaniaId) {
      await this.validarCampania(dto.campaniaId, organizacionId, fechaSiembra);
    }

    return this.prisma.siembra.create({
      data: {
        loteId: dto.loteId,
        tipoCultivoId: dto.tipoCultivoId,
        usuarioId,
        fechaSiembra,
        densidad: dto.densidad,
        observaciones: dto.observaciones,
        campaniaId: dto.campaniaId,
      },
      include: {
        lote: { include: { campo: true } },
        tipoCultivo: true,
        campania: { select: { id: true, nombre: true } },
        registradaPor: { select: { id: true, nombre: true, apellido: true } },
      },
    });
  }

  async update(
    id: number,
    dto: UpdateSiembraDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    const siembra = await this.findOne(id, usuarioId, organizacionId);
    const fechaSiembra = dto.fechaSiembra ? new Date(dto.fechaSiembra) : siembra.fechaSiembra;
    if (dto.campaniaId) {
      await this.validarCampania(dto.campaniaId, organizacionId, fechaSiembra);
    }
    return this.prisma.siembra.update({
      where: { id },
      data: {
        ...dto,
        fechaSiembra: dto.fechaSiembra ? fechaSiembra : undefined,
      },
      include: {
        lote: { include: { campo: true } },
        tipoCultivo: true,
        campania: { select: { id: true, nombre: true } },
      },
    });
  }

  async addCosecha(
    siembraId: number,
    dto: CreateCosechaDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.findOne(siembraId, usuarioId, organizacionId);
    return this.prisma.cosecha.create({
      data: {
        siembraId,
        usuarioId,
        fechaCosecha: new Date(dto.fechaCosecha),
        rendimientoKgHa: dto.rendimientoKgHa,
        totalKg: dto.totalKg,
        humedad: dto.humedad,
        observaciones: dto.observaciones,
      },
      include: { registradaPor: { select: { id: true, nombre: true, apellido: true } } },
    });
  }

  async importarCosechas(dto: ImportarCosechasDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Siembras');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'COSECHAS', dto.idempotencyKey, dto,
      tx => this.importarCosechas({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    if (!dto.cosechas.length) throw new ConflictException('No hay cosechas para importar.');
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Siembras');
    const rows = dto.cosechas;
    const siembrasIds = [...new Set(rows.map((row) => row.siembraId))];
    const siembras = await database.siembra.findMany({
      where: { id: { in: siembrasIds }, lote: { campo: { organizacionId } } },
      select: { id: true, loteId: true, fechaSiembra: true, cosechas: { select: { fechaCosecha: true } } },
    });
    if (siembras.length !== siembrasIds.length) throw new ForbiddenException('Hay siembras inexistentes o fuera de esta organización.');
    for (const row of rows) {
      const siembra = siembras.find((item) => item.id === row.siembraId)!;
      if (new Date(row.fechaCosecha) < siembra.fechaSiembra) throw new ConflictException('La fecha de cosecha no puede ser anterior a la siembra.');
      if (siembra.cosechas.some((harvest) => harvest.fechaCosecha.toISOString().slice(0, 10) === row.fechaCosecha.slice(0, 10))) throw new ConflictException('Ya existe una cosecha para esa siembra y fecha.');
    }
    const uniqueDates = rows.map((row) => `${row.siembraId}:${row.fechaCosecha.slice(0, 10)}`);
    if (new Set(uniqueDates).size !== uniqueDates.length) throw new ConflictException('La planilla repite una cosecha de la misma siembra y fecha.');
    const access = await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Siembras');
    if (!access.esOwner) {
      const fields = await database.asignacionCampo.findMany({ where: { usuarioOrganizacionId: access.usuarioOrganizacionId, activo: true }, select: { campoId: true } });
      const allowed = new Set(fields.map((item) => item.campoId));
      const related = await database.lote.findMany({ where: { id: { in: [...new Set(siembras.map((item) => item.loteId))] } }, select: { id: true, campoId: true } });
      if (related.some((item) => !allowed.has(item.campoId))) throw new ForbiddenException('No tenés acceso a todos los campos vinculados.');
    }
    const write = async (tx: Prisma.TransactionClient) => {
      const created: CosechaModel[] = [];
      for (const row of rows) created.push(await tx.cosecha.create({ data: { siembraId: row.siembraId, usuarioId, fechaCosecha: new Date(row.fechaCosecha), rendimientoKgHa: row.rendimientoKgHa, totalKg: row.totalKg, humedad: row.humedad, observaciones: row.observaciones?.trim() || null } }));
      return { importadas: created.length, cosechas: created };
    };
    return transaction ? write(transaction) : this.prisma.$transaction(write, IMPORT_TRANSACTION_OPTIONS);
  }

  async addAplicacion(
    siembraId: number,
    dto: CreateAplicacionDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.findOne(siembraId, usuarioId, organizacionId);
    await this.memberAccessService.requireModule(
      usuarioId,
      organizacionId,
      'Insumos',
    );
    const insumo = await this.prisma.insumo.findFirst({
      where: { id: dto.insumoId, organizacionId },
      select: { id: true },
    });
    if (!insumo) {
      throw new NotFoundException('Insumo no encontrado');
    }
    return this.prisma.aplicacionInsumo.create({
      data: {
        siembraId,
        insumoId: dto.insumoId,
        usuarioId,
        fecha: new Date(dto.fecha),
        cantidad: dto.cantidad,
        unidad: dto.unidad,
        observaciones: dto.observaciones,
      },
      include: {
        insumo: true,
        registradaPor: { select: { id: true, nombre: true, apellido: true } },
      },
    });
  }

  async importarAplicaciones(dto: ImportarAplicacionesDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Insumos');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'APLICACIONES', dto.idempotencyKey, dto,
      tx => this.importarAplicaciones({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    if (!dto.aplicaciones.length) throw new ConflictException('No hay aplicaciones para importar.');
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Insumos');
    const siembraIds = [...new Set(dto.aplicaciones.map((item) => item.siembraId))];
    for (const id of siembraIds) await this.findOne(id, usuarioId, organizacionId);
    const insumoIds = [...new Set(dto.aplicaciones.map((item) => item.insumoId))];
    const insumos = await database.insumo.findMany({ where: { id: { in: insumoIds }, organizacionId }, select: { id: true } });
    if (insumos.length !== insumoIds.length) throw new ForbiddenException('Hay insumos inexistentes o de otra organización.');
    const duplicated = new Set<string>();
    for (const row of dto.aplicaciones) {
      const key = `${row.siembraId}:${row.insumoId}:${row.fecha.slice(0, 10)}`;
      if (duplicated.has(key)) throw new ConflictException('La planilla repite una aplicación del mismo insumo en la misma fecha.');
      duplicated.add(key);
    }
    const existing = await database.aplicacionInsumo.findMany({ where: { siembraId: { in: siembraIds }, insumoId: { in: insumoIds } }, select: { siembraId: true, insumoId: true, fecha: true } });
    if (existing.some(row => duplicated.has(`${row.siembraId}:${row.insumoId}:${row.fecha.toISOString().slice(0, 10)}`))) throw new ConflictException('Ya existe una aplicación de ese insumo para la misma siembra y fecha.');
    const write = async (tx: Prisma.TransactionClient) => {
      const created: AplicacionInsumoModel[] = [];
      for (const row of dto.aplicaciones) created.push(await tx.aplicacionInsumo.create({ data: { siembraId: row.siembraId, insumoId: row.insumoId, usuarioId, fecha: new Date(row.fecha), cantidad: row.cantidad, unidad: row.unidad.trim(), observaciones: row.observaciones?.trim() || null } }));
      return { importadas: created.length, aplicaciones: created };
    };
    return transaction ? write(transaction) : this.prisma.$transaction(write, IMPORT_TRANSACTION_OPTIONS);
  }
}
