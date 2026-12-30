import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { EstadoTarea, RepetirTarea } from '@prisma/client';
import { BadRequestException } from '@nestjs/common';
import { ImportarTareasDto } from './dto/tareas.dto';
import { PrismaService } from '../prisma/prisma.service';
import { ImportRequestsService } from '../imports/import-requests.service';
import type { Prisma } from '@prisma/client';
import { MemberAccessService } from '../organizations/member-access.service';
import { CreateTareaDto, UpdateTareaDto, UpdateTareaEstadoDto } from './dto/tareas.dto';

@Injectable()
export class TareasService {
  constructor(
    private prisma: PrismaService,
    private memberAccessService: MemberAccessService,
    private readonly importRequests: ImportRequestsService = new ImportRequestsService(prisma),
  ) {}

  async importar(dto: ImportarTareasDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Tareas');
    if (dto.idempotencyKey) return this.importRequests.run(organizacionId, usuarioId, 'TAREAS', dto.idempotencyKey, dto,
      tx => this.importar({ ...dto, idempotencyKey: undefined }, usuarioId, organizacionId, tx));
    const database = transaction ?? this.prisma;
    const acceso = await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Tareas');
    if (!dto.tareas.length || dto.tareas.length > 500) throw new BadRequestException('Importá entre 1 y 500 tareas.');
    const key = (row: { titulo: string; fechaProgramada: string | Date; campoId?: number | null }) =>
      [row.titulo.trim().toLowerCase(), new Date(row.fechaProgramada).toISOString().slice(0,10), row.campoId ?? ''].join('|');
    const keys = dto.tareas.map(key);
    if (new Set(keys).size !== keys.length) throw new BadRequestException('La planilla repite tareas con el mismo título, campo y fecha.');
    for (const row of dto.tareas) {
      if (!row.titulo.trim()) throw new BadRequestException('Hay títulos vacíos.');
      if (row.fechaLimite && new Date(row.fechaLimite) < new Date(row.fechaProgramada)) throw new BadRequestException('La fecha límite no puede ser anterior a la programada.');
      if (!acceso.esOwner && !row.campoId) throw new ForbiddenException('Elegí un campo asignado.');
      if (row.campoId) {
        const campo = await database.campo.findFirst({ where: { id: row.campoId, organizacionId }, select: { id: true } });
        if (!campo) throw new BadRequestException('El campo no pertenece a esta organización.');
        if (!acceso.esOwner) {
          if (!acceso.usuarioOrganizacionId) throw new ForbiddenException();
          const assignment = await database.asignacionCampo.findFirst({ where: { campoId: row.campoId, usuarioOrganizacionId: acceso.usuarioOrganizacionId, activo: true }, select: { id: true } });
          if (!assignment) throw new ForbiddenException('No tenés acceso al campo.');
        }
      }
    }
    const existing = await database.tareaRural.findMany({ where: { organizacionId }, select: { titulo: true, fechaProgramada: true, campoId: true } });
    const known = new Set(existing.map(key));
    if (keys.some(item => known.has(item))) throw new BadRequestException('Ya existe una de las tareas. Revisá título, campo y fecha.');
    const result = await database.tareaRural.createMany({ data: dto.tareas.map(row => ({
      ...row, titulo: row.titulo.trim(), usuarioId, organizacionId,
      fechaProgramada: new Date(row.fechaProgramada), fechaLimite: row.fechaLimite ? new Date(row.fechaLimite) : undefined,
    })) });
    return { importados: result.count };
  }

  async findAll(usuarioId: number, organizacionId: number) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Tareas');
    return this.prisma.tareaRural.findMany({
      where: { organizacionId },
      include: { campo: { select: { id: true, nombre: true } } },
      orderBy: [{ fechaProgramada: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(id: number, usuarioId: number, organizacionId: number) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Tareas');
    const tarea = await this.prisma.tareaRural.findUnique({
      where: { id },
      include: { campo: { select: { id: true, nombre: true } } },
    });
    if (!tarea) throw new NotFoundException('Tarea no encontrada');
    if (tarea.organizacionId !== organizacionId) throw new ForbiddenException();
    return tarea;
  }

  async create(dto: CreateTareaDto, usuarioId: number, organizacionId: number) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Tareas');
    return this.prisma.tareaRural.create({
      data: {
        titulo: dto.titulo,
        descripcion: dto.descripcion,
        tipo: dto.tipo,
        prioridad: dto.prioridad,
        fechaProgramada: new Date(dto.fechaProgramada),
        fechaLimite: dto.fechaLimite ? new Date(dto.fechaLimite) : undefined,
        repetir: dto.repetir,
        campoId: dto.campoId,
        observaciones: dto.observaciones,
        usuarioId,
        organizacionId,
      },
      include: { campo: { select: { id: true, nombre: true } } },
    });
  }

  async update(id: number, dto: UpdateTareaDto, usuarioId: number, organizacionId: number) {
    await this.findOne(id, usuarioId, organizacionId);
    return this.prisma.tareaRural.update({
      where: { id },
      data: {
        titulo: dto.titulo,
        descripcion: dto.descripcion,
        tipo: dto.tipo,
        prioridad: dto.prioridad,
        fechaProgramada: dto.fechaProgramada ? new Date(dto.fechaProgramada) : undefined,
        fechaLimite: dto.fechaLimite ? new Date(dto.fechaLimite) : undefined,
        repetir: dto.repetir,
        campoId: dto.campoId,
        observaciones: dto.observaciones,
      },
      include: { campo: { select: { id: true, nombre: true } } },
    });
  }

  async updateEstado(id: number, dto: UpdateTareaEstadoDto, usuarioId: number, organizacionId: number) {
    const tarea = await this.findOne(id, usuarioId, organizacionId);
    const tareaActualizada = await this.prisma.tareaRural.update({
      where: { id },
      data: {
        estado: dto.estado,
        fechaCompletada: dto.estado === 'COMPLETADA' ? new Date() : null,
      },
      include: { campo: { select: { id: true, nombre: true } } },
    });

    const debeCrearSiguiente =
      dto.estado === EstadoTarea.COMPLETADA
      && tarea.estado !== EstadoTarea.COMPLETADA
      && tarea.repetir !== RepetirTarea.UNICA;

    if (!debeCrearSiguiente) return tareaActualizada;

    const fechaProgramada = this.obtenerProximaFecha(tarea.fechaProgramada, tarea.repetir);
    const diferenciaLimite = tarea.fechaLimite
      ? tarea.fechaLimite.getTime() - tarea.fechaProgramada.getTime()
      : null;
    const siguienteTarea = await this.prisma.tareaRural.upsert({
      where: { tareaOrigenId: tarea.id },
      create: {
        usuarioId: tarea.usuarioId,
        titulo: tarea.titulo,
        descripcion: tarea.descripcion,
        tipo: tarea.tipo,
        prioridad: tarea.prioridad,
        fechaProgramada,
        fechaLimite: diferenciaLimite === null
          ? null
          : new Date(fechaProgramada.getTime() + diferenciaLimite),
        repetir: tarea.repetir,
        campoId: tarea.campoId,
        observaciones: tarea.observaciones,
        organizacionId: tarea.organizacionId,
        tareaOrigenId: tarea.id,
      },
      update: {},
      include: { campo: { select: { id: true, nombre: true } } },
    });

    return { ...tareaActualizada, siguienteTarea };
  }

  private obtenerProximaFecha(fechaBase: Date, repetir: RepetirTarea) {
    let proximaFecha = this.sumarPeriodo(fechaBase, repetir);
    const inicioHoy = new Date();
    inicioHoy.setHours(0, 0, 0, 0);

    while (proximaFecha < inicioHoy) {
      proximaFecha = this.sumarPeriodo(proximaFecha, repetir);
    }

    return proximaFecha;
  }

  private sumarPeriodo(fecha: Date, repetir: RepetirTarea) {
    const siguiente = new Date(fecha);
    if (repetir === RepetirTarea.SEMANAL) {
      siguiente.setDate(siguiente.getDate() + 7);
      return siguiente;
    }
    if (repetir === RepetirTarea.QUINCENAL) {
      siguiente.setDate(siguiente.getDate() + 15);
      return siguiente;
    }

    const dia = siguiente.getDate();
    siguiente.setDate(1);
    siguiente.setMonth(siguiente.getMonth() + 1);
    const ultimoDia = new Date(
      siguiente.getFullYear(),
      siguiente.getMonth() + 1,
      0,
    ).getDate();
    siguiente.setDate(Math.min(dia, ultimoDia));
    return siguiente;
  }

  async remove(id: number, usuarioId: number, organizacionId: number) {
    await this.findOne(id, usuarioId, organizacionId);
    return this.prisma.tareaRural.delete({ where: { id } });
  }
}
