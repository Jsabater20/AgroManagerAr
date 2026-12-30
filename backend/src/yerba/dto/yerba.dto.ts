import { ArrayMaxSize, IsArray, IsDateString, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ImportConfirmationDto } from '../../imports/import-confirmation.dto';

export class CreateCuadroYerbaDto {
  @IsInt()
  @Type(() => Number)
  campoId!: number;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  loteId?: number;

  @IsNotEmpty()
  @IsString()
  nombre!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  superficieHa?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  edadPlantacion?: number;

  @IsOptional()
  @IsString()
  observaciones?: string;
}

export class CreateCosechaYerbaDto {
  @IsDateString()
  fechaCosecha!: string;

  @IsNumber()
  @Min(0.01)
  @Type(() => Number)
  kgHojaVerde!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  kgCanchada?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  jornales?: number;

  @IsOptional()
  @IsString()
  observaciones?: string;
}

export class ImportarCuadrosYerbaDto extends ImportConfirmationDto { @IsArray() @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => CreateCuadroYerbaDto) cuadros!: CreateCuadroYerbaDto[]; }
export class CosechaYerbaImportadaDto extends CreateCosechaYerbaDto { @IsInt() @Min(1) cuadroId!: number; }
export class ImportarCosechasYerbaDto extends ImportConfirmationDto { @IsArray() @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => CosechaYerbaImportadaDto) cosechas!: CosechaYerbaImportadaDto[]; }
