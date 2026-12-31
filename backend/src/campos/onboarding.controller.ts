import { BadRequestException, Body, Controller, ForbiddenException, Post, Request, UseGuards } from '@nestjs/common';
import { IsDefined, IsOptional, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { MemberAccessService } from '../organizations/member-access.service';
import { PlanService } from '../plan/plan.service';
import { ImportRequestsService } from '../imports/import-requests.service';
import { ImportConfirmationDto } from '../imports/import-confirmation.dto';
import { Auditar } from '../audit/decorators/audit.decorator';
import { CamposService } from './campos.service';
import { CreateCampoDto, CreateLoteDto } from './dto/campos.dto';

export class OnboardingCampoDto extends ImportConfirmationDto {
  @IsDefined() @ValidateNested() @Type(()=>CreateCampoDto) campo!:CreateCampoDto;
  @IsOptional() @ValidateNested() @Type(()=>CreateLoteDto) lote?:CreateLoteDto;
}

@Controller('campos/inicio')
@UseGuards(JwtAuthGuard,DemoGuard,OrganizationGuard)
export class OnboardingController {
  constructor(private readonly campos:CamposService,private readonly requests:ImportRequestsService,private readonly access:MemberAccessService,private readonly plan:PlanService) {}

  @Post() @Auditar('crear_campo_bienvenida','Campo')
  async create(@Request() req:{user:{id:number};organizacionId:number},@Body() dto:OnboardingCampoDto){
    const {esOwner}=await this.access.requireModule(req.user.id,req.organizacionId,'Campos');
    if(!esOwner)throw new ForbiddenException('Solo el owner puede configurar un campo.');
    if(!dto.idempotencyKey)throw new BadRequestException('Falta la clave de confirmación.');
    if(typeof dto.campo?.nombre!=='string'||!dto.campo.nombre.trim())throw new BadRequestException('Completá el nombre del campo.');
    if(dto.lote&&(typeof dto.lote.nombre!=='string'||!dto.lote.nombre.trim()||dto.lote.hectareas>dto.campo.hectareas))throw new BadRequestException('Completá el lote con una superficie que no supere la del campo.');
    const result=await this.requests.run(req.organizacionId,req.user.id,'BIENVENIDA_CAMPO',dto.idempotencyKey,dto,async tx=>{
      const existing=await tx.campo.findMany({where:{organizacionId:req.organizacionId},select:{nombre:true}});
      const normalized=(value:string)=>value.trim().toLocaleLowerCase().replace(/\s+/g,' ');
      if(existing.some(item=>normalized(item.nombre)===normalized(dto.campo.nombre)))throw new BadRequestException('Ya existe un campo con ese nombre. Revisá Campos antes de crear otro.');
      const campo=await this.campos.create({...dto.campo,nombre:dto.campo.nombre.trim()},req.user.id,req.organizacionId,tx);
      if(dto.lote){
        await this.plan.checkLotesLimit(req.organizacionId,1,tx);
        await tx.lote.create({data:{campoId:campo.id,nombre:dto.lote.nombre.trim(),hectareas:dto.lote.hectareas}});
      }
      return {id:campo.id,nombre:campo.nombre,conLote:Boolean(dto.lote)};
    });
    await this.campos.despuesDeCrearCampo(req.user.id);
    return result;
  }
}
