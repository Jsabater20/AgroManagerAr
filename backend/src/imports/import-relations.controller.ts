import { BadRequestException, Body, Controller, ForbiddenException, Post, Request, UseGuards } from '@nestjs/common';
import { IsEnum, IsInt, IsOptional, IsUUID, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CamposService } from '../campos/campos.service';
import { CreateCampoDto, CreateLoteDto } from '../campos/dto/campos.dto';
import { GanadoService } from '../ganado/ganado.service';
import { CreateLoteGanaderoDto } from '../ganado/dto/ganado.dto';
import { MemberAccessService } from '../organizations/member-access.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { Auditar } from '../audit/decorators/audit.decorator';
import { ImportRequestsService } from './import-requests.service';

enum TipoRelacionImportada { CAMPO='CAMPO', LOTE='LOTE', LOTE_GANADERO='LOTE_GANADERO' }
export class CrearRelacionImportadaDto {
  @IsUUID() idempotencyKey!: string;
  @IsEnum(TipoRelacionImportada) tipo!: TipoRelacionImportada;
  @IsOptional() @ValidateNested() @Type(()=>CreateCampoDto) campo?: CreateCampoDto;
  @IsOptional() @ValidateNested() @Type(()=>CreateLoteDto) lote?: CreateLoteDto;
  @IsOptional() @ValidateNested() @Type(()=>CreateLoteGanaderoDto) loteGanadero?: CreateLoteGanaderoDto;
  @IsOptional() @IsInt() @Min(1) campoId?: number;
}
@Controller('importaciones')
@UseGuards(JwtAuthGuard,DemoGuard,OrganizationGuard)
export class ImportRelationsController {
  constructor(private readonly requests:ImportRequestsService,private readonly campos:CamposService,private readonly ganado:GanadoService,private readonly access:MemberAccessService) {}
  @Post('relaciones')
  @Auditar('crear_relacion_importacion','Importacion')
  async create(@Body() dto:CrearRelacionImportadaDto,@Request() req:{user:{id:number};organizacionId:number}) {
    const org=req.organizacionId;const user=req.user.id;
    const access=await this.access.requireModule(user,org,dto.tipo==='LOTE_GANADERO'?'Ganadería':'Campos');
    if(!access.esOwner)throw new ForbiddenException('Solo el owner puede crear relaciones desde el asistente. Pedile que prepare el registro.');
    const selected=dto.tipo==='CAMPO'?dto.campo:dto.tipo==='LOTE'?dto.lote:dto.loteGanadero;
    if(!selected || typeof selected.nombre!=='string'||!selected.nombre.trim())throw new BadRequestException('Completá los datos obligatorios de la relación.');
    if(Number(Boolean(dto.campo))+Number(Boolean(dto.lote))+Number(Boolean(dto.loteGanadero))!==1 || (dto.tipo==='LOTE'&&!dto.campoId) || (dto.tipo!=='LOTE'&&dto.campoId))throw new BadRequestException('La relación no coincide con el destino seleccionado.');
    const result=await this.requests.run(org,user,'RELACION_'+dto.tipo,dto.idempotencyKey,dto,async tx=>{
      if(dto.tipo==='CAMPO') {
        const existing=await tx.campo.findFirst({where:{organizacionId:org,nombre:{equals:dto.campo!.nombre.trim(),mode:'insensitive'}},select:{id:true}});
        if(existing)throw new BadRequestException('Ya hay un campo con ese nombre. Elegilo de la lista antes de crear otro.');
        const created=await this.campos.create(dto.campo!,user,org,tx);
        return {id:created.id,nombre:created.nombre,tipo:dto.tipo};
      }
      if(dto.tipo==='LOTE') {
        const campo=await tx.campo.findFirst({where:{id:dto.campoId,organizacionId:org},select:{id:true}});
        if(!campo)throw new ForbiddenException('El campo no pertenece a este establecimiento.');
        const existing=await tx.lote.findFirst({where:{campoId:dto.campoId,nombre:{equals:dto.lote!.nombre.trim(),mode:'insensitive'}},select:{id:true}});
        if(existing)throw new BadRequestException('Ya hay un lote con ese nombre en el campo.');
        const created=await this.campos.addLote(dto.campoId!,dto.lote!,user,org,tx);
        return {id:created.id,nombre:created.nombre,tipo:dto.tipo};
      }
      const existing=await tx.loteGanadero.findFirst({where:{organizacionId:org,nombre:{equals:dto.loteGanadero!.nombre.trim(),mode:'insensitive'},estado:'ACTIVO'},select:{id:true}});
      if(existing)throw new BadRequestException('Ya hay un lote ganadero activo con ese nombre. Revisá la coincidencia.');
      const created=await this.ganado.crearLote(dto.loteGanadero!,user,org,tx);
      return {id:created.id,nombre:created.nombre,tipo:dto.tipo};
    });
    if(dto.tipo==='CAMPO')await this.campos.despuesDeCrearCampo(user);
    return result;
  }
}
