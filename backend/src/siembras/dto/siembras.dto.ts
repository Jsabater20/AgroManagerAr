import {
  IsDateString, IsEnum, IsInt, IsNotEmpty, IsNumber,
  IsOptional, IsString, Min,
  IsArray, ArrayMaxSize, ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ImportConfirmationDto } from '../../imports/import-confirmation.dto';

enum EstadoSiembra {
  EN_CURSO = 'EN_CURSO',
  COSECHADA = 'COSECHADA',
  PERDIDA = 'PERDIDA',
}

export class CreateSiembraDto {
  @IsInt()
  @Type(() => Number)
  loteId!: number;

  @IsInt()
  @Type(() => Number)
  tipoCultivoId!: number;

  @IsDateString()
  fechaSiembra!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  densidad?: number;

  @IsOptional()
  @IsString()
  observaciones?: string;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  campaniaId?: number;
}

export class ImportarSiembrasDto extends ImportConfirmationDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => CreateSiembraDto)
  siembras!: CreateSiembraDto[];
}

export class UpdateSiembraDto {
  @IsOptional()
  @IsDateString()
  fechaSiembra?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  densidad?: number;

  @IsOptional()
  @IsString()
  observaciones?: string;

  @IsOptional()
  @IsEnum(EstadoSiembra)
  estado?: EstadoSiembra;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  campaniaId?: number;
}

export class CreateCosechaDto {
  @IsDateString()
  fechaCosecha!: string;

  @IsNumber()
  @Min(0)
  @Type(() => Number)
  rendimientoKgHa!: number;

  @IsNumber()
  @Min(0)
  @Type(() => Number)
  totalKg!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  humedad?: number;

  @IsOptional()
  @IsString()
  observaciones?: string;
}

export class ImportarCosechasDto extends ImportConfirmationDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ImportarCosechaFilaDto)
  cosechas!: ImportarCosechaFilaDto[];
}

export class ImportarCosechaFilaDto extends CreateCosechaDto {
  @IsInt()
  @Type(() => Number)
  siembraId!: number;
}

export class CreateAplicacionDto {
  @IsInt()
  @Type(() => Number)
  insumoId!: number;

  @IsDateString()
  fecha!: string;

  @IsNumber()
  @Min(0)
  @Type(() => Number)
  cantidad!: number;

  @IsNotEmpty()
  unidad!: string;

  @IsOptional()
  @IsString()
  observaciones?: string;
}

export class ImportarAplicacionesDto extends ImportConfirmationDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ImportarAplicacionFilaDto)
  aplicaciones!: ImportarAplicacionFilaDto[];
}

export class ImportarAplicacionFilaDto extends CreateAplicacionDto {
  @IsInt()
  @Type(() => Number)
  siembraId!: number;
}
