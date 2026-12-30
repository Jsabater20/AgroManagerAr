import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class ImportSourceDto {
  @IsString() @MaxLength(240) archivo!: string;
  @IsString() @MaxLength(100) hoja!: string;
  @IsInt() @Min(1) @Max(500) filasLeidas!: number;
  @IsInt() @Min(0) @Max(500) filasExcluidas!: number;
}

export class ImportConfirmationDto {
  @IsOptional()
  @IsUUID()
  idempotencyKey?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ImportSourceDto)
  origenImportacion?: ImportSourceDto;
}
