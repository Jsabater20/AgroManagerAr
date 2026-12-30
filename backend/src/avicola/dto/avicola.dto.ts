import { ArrayMaxSize, IsArray, IsDateString, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ImportConfirmationDto } from '../../imports/import-confirmation.dto';
import { TipoGalponAvicola } from '@prisma/client';

export class CreateGalponAvicolaDto {
  @IsNotEmpty()
  @IsString()
  nombre!: string;

  @IsEnum(TipoGalponAvicola)
  tipo!: TipoGalponAvicola;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  capacidad?: number;

  @IsOptional()
  @IsString()
  observaciones?: string;
}

export class CreateRegistroAvicolaDto {
  @IsDateString()
  fecha!: string;

  @IsInt()
  @Min(0)
  @Type(() => Number)
  avesPresentes!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  huevos?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  mortandad?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  alimentoKg?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  pesoPromedioGr?: number;

  @IsOptional()
  @IsString()
  observaciones?: string;
}

export class ImportarGalponesAvicolasDto extends ImportConfirmationDto {
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => CreateGalponAvicolaDto)
  galpones!: CreateGalponAvicolaDto[];
}

export class ImportarRegistroAvicolaFilaDto extends CreateRegistroAvicolaDto {
  @IsInt() @Type(() => Number)
  galponId!: number;
}

export class ImportarRegistrosAvicolasDto extends ImportConfirmationDto {
  @IsArray() @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => ImportarRegistroAvicolaFilaDto)
  registros!: ImportarRegistroAvicolaFilaDto[];
}
