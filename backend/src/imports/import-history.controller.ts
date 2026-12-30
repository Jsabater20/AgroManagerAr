import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Request, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { Auditar } from '../audit/decorators/audit.decorator';
import { ImportHistoryService } from './import-history.service';
import { importModules } from './import-manifest';
import type { ImportModule } from './import-manifest';

export class ImportHistoryQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100000) pagina?: number;
  @IsOptional() @IsIn(Object.keys(importModules)) modulo?: ImportModule;
}
export class ReverseImportDto {
  @IsUUID() confirmarId!: string;
  @IsString() @Matches(/^[a-f0-9]{64}$/) token!: string;
  @IsString() @Length(5, 500) @MaxLength(500) @Matches(/\S.{3,}\S/s) motivo!: string;
}
type HistoryRequest = { user: { id: number }; organizacionId: number };
@Controller('importaciones/historial')
@UseGuards(JwtAuthGuard, DemoGuard, OrganizationGuard)
export class ImportHistoryController {
  constructor(private readonly history: ImportHistoryService) {}
  @Get()
  list(@Request() req: HistoryRequest, @Query() query: ImportHistoryQuery) { return this.history.list(req.user.id, req.organizacionId, query.pagina ?? 1, query.modulo); }
  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string, @Request() req: HistoryRequest) { return this.history.detail(id, req.user.id, req.organizacionId); }
  @Get(':id/revision')
  preview(@Param('id', ParseUUIDPipe) id: string, @Request() req: HistoryRequest) { return this.history.preview(id, req.user.id, req.organizacionId); }
  @Post(':id/revertir')
  @Auditar('revertir_importacion', 'Importacion')
  reverse(@Param('id', ParseUUIDPipe) id: string, @Request() req: HistoryRequest, @Body() body: ReverseImportDto) { return this.history.reverse(id, req.user.id, req.organizacionId, body); }
}
