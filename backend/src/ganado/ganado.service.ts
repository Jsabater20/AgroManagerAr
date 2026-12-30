import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import type { Animal as AnimalModel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { hasAnimalIdentity } from './animal-identity';
import type { Prisma } from '@prisma/client';
import { ImportRequestsService } from '../imports/import-requests.service';
import { IMPORT_TRANSACTION_OPTIONS } from '../common/import-options';
import { PlanService } from '../plan/plan.service';
import { MemberAccessService } from '../organizations/member-access.service';
import {
  CreateAnimalDto,
  UpdateAnimalDto,
  CreatePrenezDto,
  UpdatePrenezEstadoDto,
  CreateRegistroPesoDto,
  CreateLoteGanaderoDto,
  CreateRegistroLoteGanaderoDto,
  CerrarLoteGanaderoDto,
  ImportarAnimalesDto,
} from './dto/ganado.dto';

const GESTATION_DAYS: Record<string, number> = {
  BOVINO: 283,
  PORCINO: 114,
  EQUINO: 340,
  OVINO: 147,
  CAPRINO: 150,
  AVIAR: 21,
};

@Injectable()
export class GanadoService {
  constructor(
    private prisma: PrismaService,
    private planService: PlanService,
    private memberAccessService: MemberAccessService,
    private readonly importRequests: ImportRequestsService = new ImportRequestsService(prisma),
  ) {}

  async findAll(usuarioId: number, organizacionId: number) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    return this.prisma.animal.findMany({
      where: { organizacionId },
      include: {
        preneces: { orderBy: { createdAt: 'desc' } },
        loteGanadero: { select: { id: true, nombre: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listarLotes(usuarioId: number, organizacionId: number) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    return this.prisma.loteGanadero.findMany({
      where: { organizacionId },
      include: {
        registros: {
          include: { usuario: { select: { id: true, nombre: true, apellido: true } } },
          orderBy: { fecha: 'desc' },
          take: 5,
        },
        _count: { select: { animales: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async crearLote(dto: CreateLoteGanaderoDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    return (transaction??this.prisma).loteGanadero.create({
      data: {
        ...dto,
        nombre: dto.nombre.trim(),
        fechaIngreso: new Date(dto.fechaIngreso),
        cantidadActual: dto.cantidadInicial,
        pesoPromedioActualKg: dto.pesoPromedioIngresoKg,
        usuarioId,
        organizacionId,
      },
      include: { registros: true, _count: { select: { animales: true } } },
    });
  }

  async registrarLote(id: number, dto: CreateRegistroLoteGanaderoDto, usuarioId: number, organizacionId: number) {
    const lote = await this.prisma.loteGanadero.findFirst({ where: { id, organizacionId, estado: 'ACTIVO' } });
    if (!lote) throw new NotFoundException('Lote ganadero activo no encontrado');
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    return this.prisma.$transaction(async (tx) => {
      const registro = await tx.registroLoteGanadero.create({ data: { ...dto, fecha: new Date(dto.fecha), alimentoKg: dto.alimentoKg ?? 0, bajas: dto.bajas ?? 0, loteGanaderoId: id, usuarioId } });
      await tx.loteGanadero.update({ where: { id }, data: { cantidadActual: dto.cantidadActual, pesoPromedioActualKg: dto.pesoPromedioKg ?? lote.pesoPromedioActualKg } });
      return registro;
    });
  }

  async cerrarLoteSimple(id: number, dto: CerrarLoteGanaderoDto, usuarioId: number, organizacionId: number) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    const lote = await this.prisma.loteGanadero.findFirst({ where: { id, organizacionId, estado: 'ACTIVO' }, select: { id: true } });
    if (!lote) throw new NotFoundException('Lote ganadero activo no encontrado');
    return this.prisma.loteGanadero.update({ where: { id }, data: { estado: 'CERRADO', fechaEgreso: new Date(dto.fechaEgreso), precioVentaTotal: dto.precioVentaTotal } });
  }

  async findOne(id: number, usuarioId: number, organizacionId: number) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    const animal = await this.prisma.animal.findUnique({
      where: { id },
      include: { preneces: { orderBy: { createdAt: 'desc' } } },
    });
    if (!animal) throw new NotFoundException('Animal no encontrado');
    if (animal.organizacionId !== organizacionId) throw new ForbiddenException();
    return animal;
  }

  async create(dto: CreateAnimalDto, usuarioId: number, organizacionId: number) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    if (!hasAnimalIdentity(dto)) throw new BadRequestException('Ingresá un nombre provisorio o una caravana para identificar al animal.');
    await this.validarCaravana(dto.caravana, organizacionId);
    await this.planService.checkAnimalesLimit(organizacionId);
    const loteGanaderoId = await this.validarLoteGanadero(
      dto.loteGanaderoId,
      dto.especie,
      organizacionId,
    );
    return this.prisma.animal.create({
      data: {
        nombre: dto.nombre?.trim() || null,
        caravana: dto.caravana?.trim().toUpperCase() || null,
        especie: dto.especie,
        sexo: dto.sexo,
        categoria: dto.categoria,
        peso: dto.peso,
        fechaNacimiento: dto.fechaNacimiento
          ? new Date(dto.fechaNacimiento)
          : undefined,
        observaciones: dto.observaciones,
        usuarioId,
        organizacionId,
        loteGanaderoId,
      },
      include: { preneces: true, loteGanadero: { select: { id: true, nombre: true } } },
    });
  }

  async importarAnimales(dto: ImportarAnimalesDto, usuarioId: number, organizacionId: number, transaction?: Prisma.TransactionClient) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    if(dto.idempotencyKey) return this.importRequests.run(organizacionId,usuarioId,'ANIMALES',dto.idempotencyKey,dto,
      tx=>this.importarAnimales({...dto,idempotencyKey:undefined},usuarioId,organizacionId,tx));
    const database=transaction??this.prisma;
    if (!dto.animales.length) throw new BadRequestException('No hay animales para importar.');
    if (dto.animales.some(animal => !hasAnimalIdentity(animal))) throw new BadRequestException('Cada animal necesita un nombre (puede ser provisorio) o una caravana.');
    const caravanas = dto.animales.map((animal) => animal.caravana?.trim().toLocaleLowerCase()).filter((value): value is string => Boolean(value));
    if (new Set(caravanas).size !== caravanas.length) throw new BadRequestException('La planilla contiene caravanas repetidas. Corregilas antes de importar.');
    const existing = await database.animal.findMany({ where: { organizacionId, caravana: { in: caravanas, mode: 'insensitive' } }, select: { caravana: true } });
    if (existing.length) throw new BadRequestException(`Ya existe una caravana registrada: ${existing[0].caravana}.`);
    const names=dto.animales.map(row=>row.nombre?.trim().toLowerCase()).filter((name):name is string=>Boolean(name));
    const provisional=dto.animales.filter(row=>!row.caravana?.trim()).map(row=>row.nombre!.trim().toLowerCase());
    if(!dto.confirmarCoincidencias && provisional.length) {
      const possible=await database.animal.findMany({where:{organizacionId,nombre:{in:provisional,mode:'insensitive'}},select:{nombre:true}});
      if(possible.length || provisional.some(name=>names.filter(candidate=>candidate===name).length>1)) throw new BadRequestException('Hay nombres provisorios repetidos. Revisá si son animales distintos o agregá sus caravanas; no se actualizará ninguno existente.');
    }
    if(transaction) await this.planService.checkAnimalesBatchLimit(organizacionId,dto.animales.length,transaction);
    else await this.planService.checkAnimalesBatchLimit(organizacionId,dto.animales.length);
    const loteIds = [...new Set(dto.animales.map((animal) => animal.loteGanaderoId).filter((id): id is number => Boolean(id)))];
    if (loteIds.length) {
      const lotes = await database.loteGanadero.findMany({ where: { id: { in: loteIds }, organizacionId, estado: 'ACTIVO' }, select: { id: true } });
      if (lotes.length !== loteIds.length) throw new BadRequestException('Uno o más lotes ya no están disponibles en esta organización.');
      if (dto.animales.some((animal) => animal.loteGanaderoId && animal.especie !== 'BOVINO')) throw new BadRequestException('Solo se pueden vincular animales bovinos a lotes ganaderos.');
    }
    const write = async (tx: Prisma.TransactionClient) => {
      const created: AnimalModel[] = [];
      for (const animal of dto.animales) {
        created.push(await tx.animal.create({ data: {
          nombre: animal.nombre?.trim() || null, caravana: animal.caravana?.trim().toUpperCase() || null,
          especie: animal.especie, sexo: animal.sexo, categoria: animal.categoria,
          peso: animal.peso, fechaNacimiento: animal.fechaNacimiento ? new Date(animal.fechaNacimiento) : undefined,
          observaciones: animal.observaciones?.trim() || null, usuarioId, organizacionId,
          loteGanaderoId: animal.loteGanaderoId,
        } }));
      }
      return { importados: created.length, animales: created };
    };
    return transaction ? write(transaction) : this.prisma.$transaction(write,IMPORT_TRANSACTION_OPTIONS);
  }

  async update(
    id: number,
    dto: UpdateAnimalDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    const animal = await this.findOne(id, usuarioId, organizacionId);
    if (!hasAnimalIdentity({ nombre: dto.nombre === undefined ? animal.nombre : dto.nombre, caravana: dto.caravana === undefined ? animal.caravana : dto.caravana })) throw new BadRequestException('El animal debe conservar al menos un nombre o una caravana.');
    if (dto.caravana !== undefined) await this.validarCaravana(dto.caravana, organizacionId, id);
    const loteGanaderoId = await this.validarLoteGanadero(
      dto.loteGanaderoId,
      animal.especie,
      organizacionId,
    );
    return this.prisma.animal.update({
      where: { id },
      data: {
        nombre: dto.nombre !== undefined ? dto.nombre?.trim() || null : undefined,
        caravana: dto.caravana !== undefined ? dto.caravana?.trim().toUpperCase() || null : undefined,
        categoria: dto.categoria,
        peso: dto.peso,
        fechaNacimiento: dto.fechaNacimiento
          ? new Date(dto.fechaNacimiento)
          : undefined,
        observaciones: dto.observaciones,
        loteGanaderoId,
      },
      include: { preneces: true, loteGanadero: { select: { id: true, nombre: true } } },
    });
  }

  async remove(id: number, usuarioId: number, organizacionId: number) {
    await this.findOne(id, usuarioId, organizacionId);
    return this.prisma.animal.delete({ where: { id } });
  }

  private async validarCaravana(caravana: string | null | undefined, organizacionId: number, exceptId?: number) {
    if (!caravana?.trim()) return;
    const existing = await this.prisma.animal.findFirst({ where: { organizacionId, caravana: { equals: caravana.trim(), mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
    if (existing) throw new BadRequestException('Esa caravana ya está registrada en este establecimiento.');
  }

  async addPrenez(
    animalId: number,
    dto: CreatePrenezDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    const animal = await this.findOne(animalId, usuarioId, organizacionId);
    const fechaInicio = new Date(dto.fechaInicio);
    const days = GESTATION_DAYS[animal.especie] ?? 283;
    const fechaEstimadaParto = new Date(fechaInicio);
    fechaEstimadaParto.setDate(fechaEstimadaParto.getDate() + days);

    return this.prisma.prenez.create({
      data: {
        animalId,
        fechaInicio,
        fechaEstimadaParto,
        observaciones: dto.observaciones,
      },
    });
  }

  async updatePrenezEstado(
    prenezId: number,
    dto: UpdatePrenezEstadoDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    const prenez = await this.prisma.prenez.findUnique({
      where: { id: prenezId },
      include: { animal: true },
    });
    if (!prenez) throw new NotFoundException('Preñez no encontrada');
    if (prenez.animal.organizacionId !== organizacionId) throw new ForbiddenException();

    return this.prisma.prenez.update({
      where: { id: prenezId },
      data: { estado: dto.estado },
    });
  }

  async getPesos(
    animalId: number,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.findOne(animalId, usuarioId, organizacionId);
    return this.prisma.registroPeso.findMany({
      where: { animalId },
      orderBy: { fecha: 'asc' },
    });
  }

  async addPeso(
    animalId: number,
    dto: CreateRegistroPesoDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.findOne(animalId, usuarioId, organizacionId);
    const registro = await this.prisma.registroPeso.create({
      data: {
        animalId,
        peso: dto.peso,
        fecha: new Date(dto.fecha),
        observaciones: dto.observaciones,
      },
    });
    await this.prisma.animal.update({
      where: { id: animalId },
      data: { peso: dto.peso },
    });
    return registro;
  }

  async removePeso(pesoId: number, usuarioId: number, organizacionId: number) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    const peso = await this.prisma.registroPeso.findUnique({
      where: { id: pesoId },
      include: { animal: true },
    });
    if (!peso) throw new NotFoundException('Registro de peso no encontrado');
    if (peso.animal.organizacionId !== organizacionId) throw new ForbiddenException();
    return this.prisma.registroPeso.delete({ where: { id: pesoId } });
  }

  async findAllLotes(usuarioId: number, organizacionId: number) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    return this.prisma.loteGanadero.findMany({
      where: { organizacionId },
      include: {
        registros: { orderBy: { fecha: 'desc' }, take: 5 },
        _count: { select: { animales: true } },
      },
      orderBy: [{ estado: 'asc' }, { fechaIngreso: 'desc' }],
    });
  }

  async createLote(
    dto: CreateLoteGanaderoDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    return this.prisma.loteGanadero.create({
      data: {
        organizacionId,
        usuarioId,
        nombre: dto.nombre.trim(),
        sistema: dto.sistema,
        cantidadInicial: dto.cantidadInicial,
        cantidadActual: dto.cantidadInicial,
        fechaIngreso: new Date(dto.fechaIngreso),
        pesoPromedioIngresoKg: dto.pesoPromedioIngresoKg,
        pesoPromedioActualKg: dto.pesoPromedioIngresoKg,
        costoCompraTotal: dto.costoCompraTotal,
        ubicacion: dto.ubicacion?.trim() || null,
        observaciones: dto.observaciones?.trim() || null,
      },
      include: { registros: true, _count: { select: { animales: true } } },
    });
  }

  async addRegistroLote(
    loteId: number,
    dto: CreateRegistroLoteGanaderoDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    const lote = await this.prisma.loteGanadero.findFirst({
      where: { id: loteId, organizacionId, estado: 'ACTIVO' },
      select: { id: true, pesoPromedioActualKg: true },
    });
    if (!lote) throw new NotFoundException('Lote ganadero activo no encontrado');

    const registro = await this.prisma.registroLoteGanadero.create({
      data: {
        loteGanaderoId: lote.id,
        usuarioId,
        fecha: new Date(dto.fecha),
        cantidadActual: dto.cantidadActual,
        pesoPromedioKg: dto.pesoPromedioKg,
        alimentoKg: dto.alimentoKg ?? 0,
        bajas: dto.bajas ?? 0,
        observaciones: dto.observaciones?.trim() || null,
      },
    });

    await this.prisma.loteGanadero.update({
      where: { id: lote.id },
      data: {
        cantidadActual: dto.cantidadActual,
        pesoPromedioActualKg: dto.pesoPromedioKg ?? lote.pesoPromedioActualKg,
      },
    });

    return registro;
  }

  async cerrarLote(
    loteId: number,
    dto: CerrarLoteGanaderoDto,
    usuarioId: number,
    organizacionId: number,
  ) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    const lote = await this.prisma.loteGanadero.findFirst({
      where: { id: loteId, organizacionId, estado: 'ACTIVO' },
      select: { id: true },
    });
    if (!lote) throw new NotFoundException('Lote ganadero activo no encontrado');

    return this.prisma.loteGanadero.update({
      where: { id: lote.id },
      data: {
        estado: 'CERRADO',
        fechaEgreso: new Date(dto.fechaEgreso),
        precioVentaTotal: dto.precioVentaTotal,
      },
    });
  }

  async removeLote(loteId: number, usuarioId: number, organizacionId: number) {
    await this.memberAccessService.requireModule(usuarioId, organizacionId, 'Ganadería');
    const lote = await this.prisma.loteGanadero.findFirst({
      where: { id: loteId, organizacionId },
      select: { id: true },
    });
    if (!lote) throw new NotFoundException('Lote ganadero no encontrado');
    await this.prisma.loteGanadero.delete({ where: { id: lote.id } });
  }

  private async validarLoteGanadero(
    loteGanaderoId: number | undefined,
    especie: string,
    organizacionId: number,
  ) {
    if (!loteGanaderoId) return undefined;
    if (especie !== 'BOVINO') {
      throw new BadRequestException('Solo podés vincular animales bovinos a un lote ganadero');
    }
    const lote = await this.prisma.loteGanadero.findFirst({
      where: { id: loteGanaderoId, organizacionId, estado: 'ACTIVO' },
      select: { id: true },
    });
    if (!lote) throw new BadRequestException('El lote ganadero seleccionado no está disponible');
    return lote.id;
  }
}
