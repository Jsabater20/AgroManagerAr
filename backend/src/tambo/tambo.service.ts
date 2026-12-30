import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { RegistroOrdene as RegistroOrdeneModel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ImportRequestsService } from '../imports/import-requests.service';
import type { Prisma } from '@prisma/client';
import { IMPORT_TRANSACTION_OPTIONS } from '../common/import-options';
import { MemberAccessService } from '../organizations/member-access.service';
import { PlanService } from '../plan/plan.service';
import { CreateRegistroOrdeneDto, ImportarOrdenesDto } from './dto/tambo.dto';

@Injectable()
export class TamboService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly memberAccessService: MemberAccessService,
    private readonly planService: PlanService,
    private readonly importRequests: ImportRequestsService = new ImportRequestsService(prisma),
  ) {}

  async findAll(usuarioId: number, organizacionId: number) {
    await this.requireAccess(usuarioId, organizacionId);
    return this.prisma.registroOrdene.findMany({
      where: { organizacionId },
      include: {
        animal: { select: { id: true, nombre: true, caravana: true, categoria: true } },
        usuario: { select: { id: true, nombre: true, apellido: true } },
      },
      orderBy: [{ fecha: 'desc' }, { createdAt: 'desc' }],
      take: 150,
    });
  }

  async resumen(usuarioId: number, organizacionId: number) {
    await this.requireAccess(usuarioId, organizacionId);
    const today = new Date();
    const inicioDia = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const inicioMes = new Date(today.getFullYear(), today.getMonth(), 1);

    const [hoy, mes, totalVacas] = await Promise.all([
      this.prisma.registroOrdene.aggregate({
        where: { organizacionId, fecha: { gte: inicioDia } },
        _sum: { litros: true },
        _count: true,
      }),
      this.prisma.registroOrdene.aggregate({
        where: { organizacionId, fecha: { gte: inicioMes } },
        _sum: { litros: true },
        _count: true,
      }),
      this.prisma.animal.count({
        where: { organizacionId, especie: 'BOVINO', sexo: 'HEMBRA' },
      }),
    ]);

    return {
      litrosHoy: hoy._sum.litros ?? 0,
      registrosHoy: hoy._count,
      litrosMes: mes._sum.litros ?? 0,
      registrosMes: mes._count,
      vacasRegistradas: totalVacas,
    };
  }

  async create(
    dto: CreateRegistroOrdeneDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.requireAccess(usuarioId, organizacionId);
    await this.planService.checkRegistrosOrdeneLimit(organizacionId);
    if (dto.animalId) {
      const animal = await this.prisma.animal.findFirst({
        where: {
          id: dto.animalId,
          organizacionId,
          especie: 'BOVINO',
          sexo: 'HEMBRA',
        },
        select: { id: true },
      });
      if (!animal) {
        throw new NotFoundException('Seleccioná una vaca registrada en este establecimiento');
      }
    }

    return this.prisma.registroOrdene.create({
      data: {
        organizacionId,
        usuarioId,
        animalId: dto.animalId,
        fecha: new Date(dto.fecha),
        turno: dto.turno,
        litros: dto.litros,
        observaciones: dto.observaciones?.trim() || null,
      },
      include: {
        animal: { select: { id: true, nombre: true, caravana: true, categoria: true } },
        usuario: { select: { id: true, nombre: true, apellido: true } },
      },
    });
  }

  async importar(dto: ImportarOrdenesDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'ORDENES', dto.idempotencyKey, dto,
      tx => this.importar({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    await this.requireAccess(usuarioId, organizacionId);
    if (!dto.registros.length) throw new ConflictException('No hay registros de ordeñe para importar.');
    await (transaction ? this.planService.checkRegistrosOrdeneBatchLimit(organizacionId, dto.registros.length, transaction) : this.planService.checkRegistrosOrdeneBatchLimit(organizacionId, dto.registros.length));
    const animalIds = [...new Set(dto.registros.map((row) => row.animalId).filter((id): id is number => Boolean(id)))];
    if (animalIds.length) {
      const animals = await database.animal.findMany({ where: { id: { in: animalIds }, organizacionId, especie: 'BOVINO', sexo: 'HEMBRA' }, select: { id: true } });
      if (animals.length !== animalIds.length) throw new NotFoundException('Hay animales que no son vacas registradas en esta organización.');
    }
    const keys = dto.registros.map((row) => `${row.animalId ?? 'tanque'}:${row.fecha.slice(0, 10)}:${row.turno}`);
    if (new Set(keys).size !== keys.length) throw new ConflictException('La planilla repite el mismo animal/tanque, fecha y turno.');
    const existing = await database.registroOrdene.findMany({ where: { organizacionId }, select: { animalId: true, fecha: true, turno: true } });
    const known = new Set(existing.map(row => `${row.animalId ?? 'tanque'}:${row.fecha.toISOString().slice(0,10)}:${row.turno}`));
    if (keys.some(key => known.has(key))) throw new ConflictException('Uno de los ordeñes ya está registrado para ese animal, fecha y turno.');
    const write = async (tx: Prisma.TransactionClient) => {
      const created: RegistroOrdeneModel[] = [];
      for (const row of dto.registros) created.push(await tx.registroOrdene.create({ data: { organizacionId, usuarioId, animalId: row.animalId, fecha: new Date(row.fecha), turno: row.turno, litros: row.litros, observaciones: row.observaciones?.trim() || null } }));
      return { importados: created.length, registros: created };
    };
    return transaction ? write(transaction) : this.prisma.$transaction(write, IMPORT_TRANSACTION_OPTIONS);
  }

  async remove(id: number, usuarioId: number, organizacionId: number) {
    const acceso = await this.requireAccess(usuarioId, organizacionId);
    const registro = await this.prisma.registroOrdene.findFirst({
      where: { id, organizacionId },
      select: { id: true, usuarioId: true },
    });
    if (!registro) throw new NotFoundException('Registro de ordeñe no encontrado');
    if (!acceso.esOwner && registro.usuarioId !== usuarioId) {
      throw new ForbiddenException('Solo podés eliminar tus propios registros');
    }
    await this.prisma.registroOrdene.delete({ where: { id } });
  }

  private requireAccess(usuarioId: number, organizacionId: number) {
    return this.memberAccessService.requireModule(
      usuarioId,
      organizacionId,
      'Ganadería',
    );
  }
}
