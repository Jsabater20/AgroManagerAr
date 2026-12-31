import { ArrayMaxSize, ArrayMinSize, IsArray, IsDateString, IsIn, IsInt, IsOptional, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateRegistroPrecipitacionDto } from '../clima/dto/registro-precipitacion.dto';
import { CreateActividadDto } from '../actividades/dto/create-actividad.dto';
import { CreateCostoEstimadoDto } from '../costos-productivos/dto/create-costo-estimado.dto';
import { CreateCostoActividadDto } from '../costos-productivos/dto/create-costo-actividad.dto';
import { ImportConfirmationDto } from './import-confirmation.dto';
export class ImportedWork extends CreateActividadDto {
  @IsIn(['PENDIENTE','COMPLETADA']) estado!:'PENDIENTE'|'COMPLETADA';
  @IsOptional() @IsDateString() fechaRealFin?:string;
}
export class ImportedRealCost extends CreateCostoActividadDto {
  @IsInt() @Min(1) actividadId!:number;
  @IsOptional() @IsInt() @Min(1) movimientoId?:number;
}
export class ImportRainDto extends ImportConfirmationDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>CreateRegistroPrecipitacionDto) registros!:CreateRegistroPrecipitacionDto[]; }
export class ImportWorkDto extends ImportConfirmationDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>ImportedWork) registros!:ImportedWork[]; }
export class ImportEstimatedCostsDto extends ImportConfirmationDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>CreateCostoEstimadoDto) registros!:CreateCostoEstimadoDto[]; }
export class ImportRealCostsDto extends ImportConfirmationDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>ImportedRealCost) registros!:ImportedRealCost[]; }
