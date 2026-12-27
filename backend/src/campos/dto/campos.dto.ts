import {
  IsNotEmpty,
  ValidateBy,
  IsNumber,
  IsEnum,
  IsArray,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { isCampoGeometry } from '../campo-geometry';
import type { CampoGeometry } from '../campo-geometry';
import { ActividadProductiva, NivelRiesgoHidrico } from '@prisma/client';

const GeometriaCampo = () =>
  ValidateBy({
    name: 'geometriaCampo',
    validator: {
      validate: isCampoGeometry,
      defaultMessage: () =>
        'La geometría debe ser un punto o contorno GeoJSON válido con un máximo de 1000 vértices.',
    },
  });

export class CreateCampoDto {
  @IsOptional()
  @GeometriaCampo()
  geometria?: CampoGeometry | null;

  @IsNotEmpty({ message: 'El nombre es requerido' })
  nombre!: string;

  @IsNumber()
  @Min(0.1)
  @Type(() => Number)
  hectareas!: number;

  @IsOptional()
  @IsString()
  ubicacion?: string;

  @IsOptional()
  @IsString()
  propietario?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  @Type(() => Number)
  latitud?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  @Type(() => Number)
  longitud?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  provincia?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  localidad?: string;

  @IsOptional()
  @IsArray()
  @IsEnum(ActividadProductiva, { each: true })
  actividades?: ActividadProductiva[];
}

export class UpdateCampoDto {
  @IsOptional()
  @GeometriaCampo()
  geometria?: CampoGeometry | null;

  @IsOptional()
  @IsString()
  nombre?: string;

  @IsOptional()
  @IsNumber()
  @Min(0.1)
  @Type(() => Number)
  hectareas?: number;

  @IsOptional()
  @IsString()
  ubicacion?: string;

  @IsOptional()
  @IsString()
  propietario?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  @Type(() => Number)
  latitud?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  @Type(() => Number)
  longitud?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  provincia?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  localidad?: string;

  @IsOptional()
  @IsArray()
  @IsEnum(ActividadProductiva, { each: true })
  actividades?: ActividadProductiva[];
}

export class CreateLoteDto {
  @IsNotEmpty({ message: 'El nombre del lote es requerido' })
  nombre!: string;

  @IsNumber()
  @Min(0.1)
  @Type(() => Number)
  hectareas!: number;
}

export class UpdatePerfilRiesgoHidricoDto {
  @IsEnum(NivelRiesgoHidrico)
  nivel!: NivelRiesgoHidrico;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  zonasBajas?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  drenajes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  caminosYAccesos?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  infraestructuraCritica?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  sectoresSeguros?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  observaciones?: string;
}
