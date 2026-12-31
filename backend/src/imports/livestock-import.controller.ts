import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Post, Request, UseGuards } from '@nestjs/common';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsDateString, IsIn, IsInt, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { MemberAccessService } from '../organizations/member-access.service';
import { GanadoService } from '../ganado/ganado.service';
import { CreateLoteGanaderoDto, CreateRegistroPesoDto, CreateRegistroLoteGanaderoDto, CreatePrenezDto } from '../ganado/dto/ganado.dto';
import { ImportConfirmationDto } from './import-confirmation.dto';
import { ImportRequestsService } from './import-requests.service';
import { Auditar } from '../audit/decorators/audit.decorator';

class WeightRow extends CreateRegistroPesoDto { @IsInt() @Min(1) animalId!:number; }
class ControlRow extends CreateRegistroLoteGanaderoDto { @IsInt() @Min(1) loteGanaderoId!:number; }
class PregnancyRow extends CreatePrenezDto {
  @IsInt() @Min(1) animalId!:number;
  @IsDateString() fechaEstimadaParto!:string;
  @IsIn(['EN_CURSO','COMPLETADA','PERDIDA']) estado!:'EN_CURSO'|'COMPLETADA'|'PERDIDA';
}
export class LivestockLotsDto extends ImportConfirmationDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>CreateLoteGanaderoDto) registros!:CreateLoteGanaderoDto[]; }
export class LivestockWeightsDto extends ImportConfirmationDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>WeightRow) registros!:WeightRow[]; }
export class LivestockControlsDto extends ImportConfirmationDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>ControlRow) registros!:ControlRow[]; }
export class LivestockPregnanciesDto extends ImportConfirmationDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>PregnancyRow) registros!:PregnancyRow[]; }
type ImportRequest={user:{id:number};organizacionId:number};
const day=(value:string|Date)=>new Date(value).toISOString().slice(0,10);
function assertDate(value:string,minimum?:Date,maximum?:Date|null){const date=new Date(value);if(date>new Date()||(minimum&&date<minimum)||(maximum&&date>maximum))throw new BadRequestException('La fecha está fuera del período del animal o lote, o es futura.');}
function assertUnique(keys:string[],existing:string[]){const known=new Set(existing);for(const key of keys){if(known.has(key))throw new ConflictException('Hay registros repetidos o ya cargados. No se sobrescribirán.');known.add(key);}}
@Controller('importaciones/ganaderia')
@UseGuards(JwtAuthGuard,DemoGuard,OrganizationGuard)
export class LivestockImportController {
  constructor(private readonly requests:ImportRequestsService,private readonly access:MemberAccessService,private readonly ganado:GanadoService) {}
  private async owner(req:ImportRequest,key?:string){const access=await this.access.requireModule(req.user.id,req.organizacionId,'Ganadería');if(!access.esOwner)throw new ForbiddenException('Solo el owner puede importar lotes e historiales ganaderos.');if(!key)throw new BadRequestException('Falta la clave de confirmación.');}
  @Post('lotes') @Auditar('importar_lotes_ganaderos','LoteGanadero')
  async lots(@Request() req:ImportRequest,@Body() dto:LivestockLotsDto){
    await this.owner(req,dto.idempotencyKey);
    return this.requests.run(req.organizacionId,req.user.id,'LOTES_GANADEROS',dto.idempotencyKey!,dto,async tx=>{
      const existing=await tx.loteGanadero.findMany({where:{organizacionId:req.organizacionId},select:{nombre:true}});
      const norm=(name:string)=>name.trim().toLocaleLowerCase();if(dto.registros.some(row=>!row.nombre.trim()))throw new BadRequestException('Completá los nombres de los lotes.');assertUnique(dto.registros.map(row=>norm(row.nombre)),existing.map(row=>norm(row.nombre)));
      for(const row of dto.registros)assertDate(row.fechaIngreso);
      for(const row of dto.registros)await this.ganado.crearLote(row,req.user.id,req.organizacionId,tx);
      return {importados:dto.registros.length};
    });
  }
  @Post('pesajes') @Auditar('importar_pesajes','RegistroPeso')
  async weights(@Request() req:ImportRequest,@Body() dto:LivestockWeightsDto){
    await this.owner(req,dto.idempotencyKey);
    return this.requests.run(req.organizacionId,req.user.id,'PESAJES',dto.idempotencyKey!,dto,async tx=>{
      const ids=[...new Set(dto.registros.map(row=>row.animalId))];
      const animals=await tx.animal.findMany({where:{id:{in:ids},organizacionId:req.organizacionId},select:{id:true,fechaNacimiento:true}});
      if(animals.length!==ids.length)throw new ForbiddenException('Hay animales inexistentes o de otro establecimiento.');
      const existing=await tx.registroPeso.findMany({where:{animalId:{in:ids}},select:{animalId:true,fecha:true}});
      const key=(row:{animalId:number;fecha:string|Date})=>row.animalId+'|'+day(row.fecha);
      assertUnique(dto.registros.map(key),existing.map(key));
      for(const row of dto.registros)assertDate(row.fecha,animals.find(animal=>animal.id===row.animalId)?.fechaNacimiento??undefined);
      for(const row of dto.registros)await tx.registroPeso.create({data:{...row,fecha:new Date(row.fecha)}});
      return {importados:dto.registros.length};
    });
  }
  @Post('preneces') @Auditar('importar_preneces','Prenez')
  async pregnancies(@Request() req:ImportRequest,@Body() dto:LivestockPregnanciesDto){
    await this.owner(req,dto.idempotencyKey);
    return this.requests.run(req.organizacionId,req.user.id,'PRENECES',dto.idempotencyKey!,dto,async tx=>{
      const ids=[...new Set(dto.registros.map(row=>row.animalId))];
      const animals=await tx.animal.findMany({where:{id:{in:ids},organizacionId:req.organizacionId},select:{id:true,sexo:true,especie:true,fechaNacimiento:true}});
      if(animals.length!==ids.length||animals.some(animal=>animal.sexo!=='HEMBRA'||animal.especie==='AVIAR'))throw new BadRequestException('Elegí hembras de especies compatibles del establecimiento.');
      const existing=await tx.prenez.findMany({where:{animalId:{in:ids}},select:{animalId:true,fechaInicio:true,estado:true}});
      const key=(row:{animalId:number;fechaInicio:string|Date})=>row.animalId+'|'+day(row.fechaInicio);
      assertUnique(dto.registros.map(key),existing.map(key));
      const active=new Set(existing.filter(row=>row.estado==='EN_CURSO').map(row=>row.animalId));
      for(const row of dto.registros){assertDate(row.fechaInicio,animals.find(animal=>animal.id===row.animalId)?.fechaNacimiento??undefined);if(new Date(row.fechaEstimadaParto)<new Date(row.fechaInicio))throw new BadRequestException('La fecha estimada de parto no puede preceder al inicio.');if(row.estado==='EN_CURSO'){if(active.has(row.animalId))throw new ConflictException('El animal ya tiene una preñez en curso.');active.add(row.animalId);}}
      for(const row of dto.registros)await tx.prenez.create({data:{...row,fechaInicio:new Date(row.fechaInicio),fechaEstimadaParto:new Date(row.fechaEstimadaParto)}});
      return {importados:dto.registros.length};
    });
  }
  @Post('controles') @Auditar('importar_controles_ganaderos','RegistroLoteGanadero')
  async controls(@Request() req:ImportRequest,@Body() dto:LivestockControlsDto){
    await this.owner(req,dto.idempotencyKey);
    return this.requests.run(req.organizacionId,req.user.id,'CONTROLES_GANADEROS',dto.idempotencyKey!,dto,async tx=>{
      const ids=[...new Set(dto.registros.map(row=>row.loteGanaderoId))];
      const lots=await tx.loteGanadero.findMany({where:{id:{in:ids},organizacionId:req.organizacionId},select:{id:true,fechaIngreso:true,fechaEgreso:true}});
      if(lots.length!==ids.length)throw new ForbiddenException('Hay lotes ganaderos inexistentes o de otro establecimiento.');
      const existing=await tx.registroLoteGanadero.findMany({where:{loteGanaderoId:{in:ids}},select:{loteGanaderoId:true,fecha:true}});
      const key=(row:{loteGanaderoId:number;fecha:string|Date})=>row.loteGanaderoId+'|'+day(row.fecha);
      assertUnique(dto.registros.map(key),existing.map(key));
      for(const row of dto.registros){const lot=lots.find(item=>item.id===row.loteGanaderoId)!;assertDate(row.fecha,lot.fechaIngreso,lot.fechaEgreso);if(typeof row.alimentoKg!=='number'||typeof row.bajas!=='number')throw new BadRequestException('Indicá alimento y bajas, con cero solo si fue medido.');}
      for(const row of dto.registros)await tx.registroLoteGanadero.create({data:{...row,usuarioId:req.user.id,fecha:new Date(row.fecha)}});
      return {importados:dto.registros.length};
    });
  }
}
