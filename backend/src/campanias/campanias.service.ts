import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AmpliarPeriodoCampaniaDto, CreateCampaniaDto, UpdateCampaniaDto } from './dto/campanias.dto';
import { IMPORT_TRANSACTION_OPTIONS } from '../common/import-options';

@Injectable()
export class CampaniasService {
  constructor(private prisma: PrismaService) {}

  async ampliarPeriodo(id:number,usuarioId:number,organizacionId:number,dto:AmpliarPeriodoCampaniaDto){
    if(dto.fechaFin&&new Date(dto.fechaFin)<new Date(dto.fechaInicio))throw new BadRequestException('La fecha final no puede ser anterior al inicio.');
    return this.prisma.$transaction(async tx=>{
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(814231, ${organizacionId}::integer)`;
      const org=await tx.organizacion.findUnique({where:{id:organizacionId},select:{propietarioId:true}});
      if(org?.propietarioId!==usuarioId)throw new ForbiddenException('Solo el owner puede ampliar el período de una campaña.');
      const campaign=await tx.campania.findFirst({where:{id,organizacionId}});
      if(!campaign)throw new NotFoundException('Campaña no encontrada en este establecimiento.');
      const requested=new Date(dto.fechaInicio);
      const fechaInicio=requested<campaign.fechaInicio?requested:campaign.fechaInicio;
      const end=dto.fechaFin?new Date(dto.fechaFin):campaign.fechaFin;
      const fechaFin=campaign.fechaFin&&end&&end>campaign.fechaFin?end:campaign.fechaFin;
      return tx.campania.update({where:{id,organizacionId},data:{fechaInicio,fechaFin}});
    },IMPORT_TRANSACTION_OPTIONS);
  }

  findAll(usuarioId: number, organizacionId: number) {
    return this.prisma.campania.findMany({
      where: { usuarioId, organizacionId },
      include: {
        siembras: {
          include: {
            tipoCultivo: { select: { nombre: true } },
            lote: { include: { campo: { select: { nombre: true } } } },
            cosechas: true,
          },
        },
      },
      orderBy: { fechaInicio: 'desc' },
    });
  }

  async findOne(id: number, usuarioId: number, organizacionId: number) {
    const c = await this.prisma.campania.findFirst({
      where: { id, usuarioId, organizacionId },
      include: {
        siembras: {
          include: {
            tipoCultivo: { select: { nombre: true } },
            lote: { include: { campo: { select: { nombre: true } } } },
            cosechas: true,
          },
        },
      },
    });
    if (!c) throw new NotFoundException('Campaña no encontrada');
    return c;
  }

  create(usuarioId: number, organizacionId: number, dto: CreateCampaniaDto) {
    return this.prisma.campania.create({
      data: {
        ...dto,
        usuarioId,
        organizacionId,
        fechaInicio: new Date(dto.fechaInicio),
        fechaFin: dto.fechaFin ? new Date(dto.fechaFin) : undefined,
      },
    });
  }

  async update(
    id: number,
    usuarioId: number,
    organizacionId: number,
    dto: UpdateCampaniaDto,
  ) {
    await this.findOne(id, usuarioId, organizacionId);
    const data: Record<string, unknown> = { ...dto };
    if (dto.fechaInicio) data['fechaInicio'] = new Date(dto.fechaInicio);
    if (dto.fechaFin) data['fechaFin'] = new Date(dto.fechaFin);
    return this.prisma.campania.update({ where: { id }, data });
  }

  async remove(id: number, usuarioId: number, organizacionId: number) {
    await this.findOne(id, usuarioId, organizacionId);
    return this.prisma.campania.delete({ where: { id } });
  }

  async asignarSiembras(
    id: number,
    usuarioId: number,
    organizacionId: number,
    siembraIds: number[],
  ) {
    await this.findOne(id, usuarioId, organizacionId);

    const siembras = siembraIds.length
      ? await this.prisma.siembra.findMany({
          where: {
            id: { in: siembraIds },
            lote: { campo: { organizacionId } },
          },
          select: { id: true },
        })
      : [];
    if (siembras.length !== new Set(siembraIds).size) {
      throw new ForbiddenException('Una o mas siembras no pertenecen a esta organizacion');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.siembra.updateMany({
        where: {
          campaniaId: id,
          lote: { campo: { organizacionId } },
        },
        data: { campaniaId: null },
      });
      if (siembraIds.length) {
        await tx.siembra.updateMany({
          where: {
            id: { in: siembraIds },
            lote: { campo: { organizacionId } },
          },
          data: { campaniaId: id },
        });
      }
    });
    return this.findOne(id, usuarioId, organizacionId);
  }
}
