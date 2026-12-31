import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateCampoDto, CreateLoteDto } from '../campos/dto/campos.dto';
import { CreateCampaniaDto } from '../campanias/dto/campanias.dto';
import { CreateSiembraDto } from '../siembras/dto/siembras.dto';
import { ImportConfirmationDto } from './import-confirmation.dto';

export class ImportedLoteDto extends CreateLoteDto {
  @IsInt() @Min(1) campoId!: number;
}
export class HistoricalSiembraDto extends CreateSiembraDto {
  @IsIn(['EN_CURSO','COSECHADA','PERDIDA']) estado!: 'EN_CURSO' | 'COSECHADA' | 'PERDIDA';
}
export class ImportCamposDto extends ImportConfirmationDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>CreateCampoDto) campos!: CreateCampoDto[];
}
export class ImportLotesDto extends ImportConfirmationDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>ImportedLoteDto) lotes!: ImportedLoteDto[];
}
export class ImportCampaniasDto extends ImportConfirmationDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>CreateCampaniaDto) campanias!: CreateCampaniaDto[];
}
export class ImportHistoricalSiembrasDto extends ImportConfirmationDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>HistoricalSiembraDto) siembras!: HistoricalSiembraDto[];
}
