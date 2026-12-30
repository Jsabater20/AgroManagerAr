import {
  IsDateString,
  ArrayMaxSize, ArrayMinSize, IsArray, ValidateNested,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ImportConfirmationDto } from '../../imports/import-confirmation.dto';
import { EstadoTarea } from '@prisma/client';

enum TipoTarea {
  SIEMBRA = 'SIEMBRA',
  COSECHA = 'COSECHA',
  FUMIGACION = 'FUMIGACION',
  FERTILIZACION = 'FERTILIZACION',
  RIEGO = 'RIEGO',
  MANTENIMIENTO = 'MANTENIMIENTO',
  VETERINARIA = 'VETERINARIA',
  OTRO = 'OTRO',
}

enum Prioridad {
  BAJA = 'BAJA',
  MEDIA = 'MEDIA',
  ALTA = 'ALTA',
  URGENTE = 'URGENTE',
}

enum RepetirTarea {
  UNICA = 'UNICA',
  SEMANAL = 'SEMANAL',
  QUINCENAL = 'QUINCENAL',
  MENSUAL = 'MENSUAL',
}

export class CreateTareaDto {
  @IsString()
  @IsNotEmpty()
  titulo!: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsEnum(TipoTarea)
  tipo!: TipoTarea;

  @IsOptional()
  @IsEnum(Prioridad)
  prioridad?: Prioridad;

  @IsDateString()
  fechaProgramada!: string;

  @IsOptional()
  @IsDateString()
  fechaLimite?: string;

  @IsOptional()
  @IsEnum(RepetirTarea)
  repetir?: RepetirTarea;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  campoId?: number;

  @IsOptional()
  @IsString()
  observaciones?: string;
}

export class UpdateTareaDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  titulo?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsEnum(TipoTarea)
  tipo?: TipoTarea;

  @IsOptional()
  @IsEnum(Prioridad)
  prioridad?: Prioridad;

  @IsOptional()
  @IsDateString()
  fechaProgramada?: string;

  @IsOptional()
  @IsDateString()
  fechaLimite?: string;

  @IsOptional()
  @IsEnum(RepetirTarea)
  repetir?: RepetirTarea;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  campoId?: number;

  @IsOptional()
  @IsString()
  observaciones?: string;
}

export class UpdateTareaEstadoDto {
  @IsEnum(EstadoTarea)
  estado!: EstadoTarea;
}

export class ImportarTareasDto extends ImportConfirmationDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500)
  @ValidateNested({ each: true }) @Type(() => CreateTareaDto)
  tareas!: CreateTareaDto[];
}

