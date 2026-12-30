import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { GalponAvicola as GalponModel, RegistroAvicolaDiario as RegistroModel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ImportRequestsService } from '../imports/import-requests.service';
import type { Prisma } from '@prisma/client';
import { IMPORT_TRANSACTION_OPTIONS } from '../common/import-options';
import { MemberAccessService } from '../organizations/member-access.service';
import { PlanService } from '../plan/plan.service';
import { CreateGalponAvicolaDto, CreateRegistroAvicolaDto, ImportarGalponesAvicolasDto, ImportarRegistrosAvicolasDto } from './dto/avicola.dto';

@Injectable()
export class AvicolaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly memberAccessService: MemberAccessService,
    private readonly planService: PlanService,
    private readonly importRequests: ImportRequestsService = new ImportRequestsService(prisma),
  ) {}

  async findAll(usuarioId: number, organizacionId: number) {
    await this.requireAccess(usuarioId, organizacionId);
    return this.prisma.galponAvicola.findMany({
      where: { organizacionId },
      include: {
        registros: {
          include: { usuario: { select: { id: true, nombre: true, apellido: true } } },
          orderBy: { fecha: 'desc' },
          take: 30,
        },
      },
      orderBy: [{ activo: 'desc' }, { nombre: 'asc' }],
    });
  }

  async resumen(usuarioId: number, organizacionId: number) {
    await this.requireAccess(usuarioId, organizacionId);
    const today = new Date();
    const inicioDia = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const inicioMes = new Date(today.getFullYear(), today.getMonth(), 1);
    const [huevosHoy, huevosMes, mortandadMes, galponesActivos] = await Promise.all([
      this.prisma.registroAvicolaDiario.aggregate({
        where: { organizacionId, fecha: { gte: inicioDia } },
        _sum: { huevos: true },
      }),
      this.prisma.registroAvicolaDiario.aggregate({
        where: { organizacionId, fecha: { gte: inicioMes } },
        _sum: { huevos: true },
      }),
      this.prisma.registroAvicolaDiario.aggregate({
        where: { organizacionId, fecha: { gte: inicioMes } },
        _sum: { mortandad: true },
      }),
      this.prisma.galponAvicola.count({ where: { organizacionId, activo: true } }),
    ]);
    return {
      huevosHoy: huevosHoy._sum.huevos ?? 0,
      huevosMes: huevosMes._sum.huevos ?? 0,
      mortandadMes: mortandadMes._sum.mortandad ?? 0,
      galponesActivos,
    };
  }

  async createGalpon(dto: CreateGalponAvicolaDto, usuarioId: number, organizacionId: number) {
    await this.requireAccess(usuarioId, organizacionId);
    await this.planService.checkGalponesAvicolasLimit(organizacionId);
    return this.prisma.galponAvicola.create({
      data: {
        organizacionId,
        usuarioId,
        nombre: dto.nombre.trim(),
        tipo: dto.tipo,
        capacidad: dto.capacidad,
        observaciones: dto.observaciones?.trim() || null,
      },
      include: { registros: { include: { usuario: { select: { id: true, nombre: true, apellido: true } } } } },
    });
  }

  async importarGalpones(dto: ImportarGalponesAvicolasDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'GALPONES', dto.idempotencyKey, dto,
      tx => this.importarGalpones({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    await this.requireAccess(usuarioId, organizacionId);
    if (!dto.galpones.length) throw new ConflictException('No hay galpones para importar.');
    const names = dto.galpones.map((item) => item.nombre.trim().toLocaleLowerCase());
    if (new Set(names).size !== names.length) throw new ConflictException('La planilla repite nombres de galpón.');
    const existing = await database.galponAvicola.findMany({ where: { organizacionId }, select: { nombre: true } });
    const known = new Set(existing.map((item) => item.nombre.trim().toLocaleLowerCase()));
    if (names.some((name) => known.has(name))) throw new ConflictException('Ya existe un galpón con ese nombre en la organización.');
    await (transaction ? this.planService.checkGalponesAvicolasBatchLimit(organizacionId, dto.galpones.length, transaction) : this.planService.checkGalponesAvicolasBatchLimit(organizacionId, dto.galpones.length));
    const write = async (tx: Prisma.TransactionClient) => {
      const created: GalponModel[] = [];
      for (const item of dto.galpones) created.push(await tx.galponAvicola.create({ data: { organizacionId, usuarioId, nombre: item.nombre.trim(), tipo: item.tipo, capacidad: item.capacidad, observaciones: item.observaciones?.trim() || null } }));
      return { importados: created.length, galpones: created };
    };
    return transaction ? write(transaction) : this.prisma.$transaction(write, IMPORT_TRANSACTION_OPTIONS);
  }

  async importarRegistros(dto: ImportarRegistrosAvicolasDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'REGISTROS_AVICOLAS', dto.idempotencyKey, dto,
      tx => this.importarRegistros({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    await this.requireAccess(usuarioId, organizacionId);
    if (!dto.registros.length) throw new ConflictException('No hay registros avícolas para importar.');
    const galponIds = [...new Set(dto.registros.map((row) => row.galponId))];
    const galpones = await database.galponAvicola.findMany({ where: { id: { in: galponIds }, organizacionId, activo: true }, select: { id: true } });
    if (galpones.length !== galponIds.length) throw new ForbiddenException('Hay galpones inexistentes, inactivos o de otra organización.');
    const keys = dto.registros.map((row) => `${row.galponId}:${new Date(row.fecha).toISOString().slice(0, 10)}`);
    if (new Set(keys).size !== keys.length) throw new ConflictException('La planilla repite registros del mismo galpón y fecha.');
    const existing = await database.registroAvicolaDiario.findMany({ where: { organizacionId, galponId: { in: galponIds } }, select: { galponId: true, fecha: true } });
    const existingKeys = new Set(existing.map((row) => `${row.galponId}:${row.fecha.toISOString().slice(0, 10)}`));
    if (keys.some((key) => existingKeys.has(key))) throw new ConflictException('Ya existe un registro diario para uno de esos galpones y fechas.');
    await (transaction ? this.planService.checkRegistrosAvicolasBatchLimit(organizacionId, dto.registros.length, transaction) : this.planService.checkRegistrosAvicolasBatchLimit(organizacionId, dto.registros.length));
    const write = async (tx: Prisma.TransactionClient) => {
      const created: RegistroModel[] = [];
      for (const row of dto.registros) created.push(await tx.registroAvicolaDiario.create({ data: { organizacionId, galponId: row.galponId, usuarioId, fecha: new Date(row.fecha), avesPresentes: row.avesPresentes, huevos: row.huevos ?? 0, mortandad: row.mortandad ?? 0, alimentoKg: row.alimentoKg ?? 0, pesoPromedioGr: row.pesoPromedioGr, observaciones: row.observaciones?.trim() || null } }));
      return { importados: created.length, registros: created };
    };
    return transaction ? write(transaction) : this.prisma.$transaction(write, IMPORT_TRANSACTION_OPTIONS);
  }

  async createRegistro(
    galponId: number,
    dto: CreateRegistroAvicolaDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.requireAccess(usuarioId, organizacionId);
    const galpon = await this.prisma.galponAvicola.findFirst({
      where: { id: galponId, organizacionId, activo: true },
      select: { id: true },
    });
    if (!galpon) throw new NotFoundException('Galpón activo no encontrado');

    const fecha = new Date(dto.fecha);
    const existente = await this.prisma.registroAvicolaDiario.findFirst({
      where: { galponId, fecha },
      select: { id: true },
    });
    if (existente) {
      throw new ConflictException('Ya cargaste el registro de este galpón para esa fecha');
    }

    await this.planService.checkRegistrosAvicolasLimit(organizacionId);
    return this.prisma.registroAvicolaDiario.create({
      data: {
        organizacionId,
        galponId,
        usuarioId,
        fecha,
        avesPresentes: dto.avesPresentes,
        huevos: dto.huevos ?? 0,
        mortandad: dto.mortandad ?? 0,
        alimentoKg: dto.alimentoKg ?? 0,
        pesoPromedioGr: dto.pesoPromedioGr,
        observaciones: dto.observaciones?.trim() || null,
      },
      include: { usuario: { select: { id: true, nombre: true, apellido: true } } },
    });
  }

  async removeRegistro(id: number, usuarioId: number, organizacionId: number) {
    const acceso = await this.requireAccess(usuarioId, organizacionId);
    const registro = await this.prisma.registroAvicolaDiario.findFirst({
      where: { id, organizacionId },
      select: { id: true, usuarioId: true },
    });
    if (!registro) throw new NotFoundException('Registro avícola no encontrado');
    if (!acceso.esOwner && registro.usuarioId !== usuarioId) {
      throw new ForbiddenException('Solo podés eliminar tus propios registros');
    }
    await this.prisma.registroAvicolaDiario.delete({ where: { id } });
  }

  private requireAccess(usuarioId: number, organizacionId: number) {
    return this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
  }
}
