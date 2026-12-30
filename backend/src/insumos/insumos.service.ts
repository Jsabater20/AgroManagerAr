import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Insumo as InsumoModel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ImportRequestsService } from '../imports/import-requests.service';
import type { Prisma } from '@prisma/client';
import { IMPORT_TRANSACTION_OPTIONS } from '../common/import-options';
import { CreateInsumoDto, ImportarInsumosDto, UpdateInsumoDto } from './dto/insumos.dto';
import { MemberAccessService } from '../organizations/member-access.service';

@Injectable()
export class InsumosService {
  constructor(
    private prisma: PrismaService,
    private memberAccessService: MemberAccessService,
    private readonly importRequests: ImportRequestsService = new ImportRequestsService(prisma),
  ) {}

  async findAll(usuarioId: number, organizacionId: number) {
    await this.requireInsumosAccess(usuarioId, organizacionId);
    return this.prisma.insumo.findMany({
      where: { organizacionId },
      orderBy: { nombre: 'asc' },
    });
  }

  async findOne(id: number, usuarioId: number, organizacionId: number) {
    await this.requireInsumosAccess(usuarioId, organizacionId);
    const insumo = await this.prisma.insumo.findFirst({
      where: { id, organizacionId },
    });
    if (!insumo) throw new NotFoundException('Insumo no encontrado');
    return insumo;
  }

  async create(
    dto: CreateInsumoDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.requireInsumosAccess(usuarioId, organizacionId);
    return this.prisma.insumo.create({
      data: { ...dto, organizacionId },
    });
  }

  async importar(dto: ImportarInsumosDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Insumos');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'INSUMOS', dto.idempotencyKey, dto,
      tx => this.importar({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    await this.requireInsumosAccess(usuarioId, organizacionId);
    if (!dto.insumos.length) throw new ConflictException('No hay insumos para importar.');
    const names = dto.insumos.map((item) => item.nombre.trim().toLocaleLowerCase());
    if (new Set(names).size !== names.length) throw new ConflictException('La planilla repite nombres de insumos.');
    const existing = await database.insumo.findMany({ where: { organizacionId }, select: { nombre: true } });
    const existingNames = new Set(existing.map((item) => item.nombre.trim().toLocaleLowerCase()));
    const repeated = names.find((name) => existingNames.has(name));
    if (repeated) throw new ConflictException(`El insumo ${repeated} ya existe en esta organización.`);
    const write = async (tx: Prisma.TransactionClient) => {
      const created: InsumoModel[] = [];
      for (const item of dto.insumos) created.push(await tx.insumo.create({ data: { nombre: item.nombre.trim(), tipo: item.tipo, unidad: item.unidad.trim(), descripcion: item.descripcion?.trim() || null, organizacionId } }));
      return { importados: created.length, insumos: created };
    };
    return transaction ? write(transaction) : this.prisma.$transaction(write, IMPORT_TRANSACTION_OPTIONS);
  }

  async update(
    id: number,
    dto: UpdateInsumoDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.findOne(id, usuarioId, organizacionId);
    return this.prisma.insumo.update({ where: { id }, data: dto });
  }

  async remove(id: number, usuarioId: number, organizacionId: number) {
    await this.findOne(id, usuarioId, organizacionId);
    return this.prisma.insumo.delete({ where: { id } });
  }

  private requireInsumosAccess(usuarioId: number, organizacionId: number) {
    return this.memberAccessService.requireModule(
      usuarioId,
      organizacionId,
      'Insumos',
    );
  }
}
