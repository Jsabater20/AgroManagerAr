import { Body, Controller, Post, Request, UseGuards } from '@nestjs/common';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, Max, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { ImportQuotaService, quotaModules } from './import-quota.service';

class QuotaGroupDto {
  @IsInt() @Min(1) destinoId!: number;
  @IsInt() @Min(1) @Max(500) cantidad!: number;
}
export class ImportQuotaDto {
  @IsOptional() @IsInt() @Min(0) @Max(500) activas?:number;
  @IsIn(Object.keys(quotaModules)) modulo!: keyof typeof quotaModules;
  @IsInt() @Min(1) @Max(500) cantidad!: number;
  @IsArray() @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => QuotaGroupDto) grupos!: QuotaGroupDto[];
}
@Controller('importaciones/cupo')
@UseGuards(JwtAuthGuard, OrganizationGuard)
export class ImportQuotaController {
  constructor(private readonly quota: ImportQuotaService) {}
  @Post()
  preview(@Request() req: { user: { id: number }; organizacionId: number }, @Body() dto: ImportQuotaDto) {
    return this.quota.preview(req.user.id, req.organizacionId, dto);
  }
}
