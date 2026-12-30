import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { Auditar } from '../audit/decorators/audit.decorator';
import { AvicolaService } from './avicola.service';
import { CreateGalponAvicolaDto, CreateRegistroAvicolaDto, ImportarGalponesAvicolasDto, ImportarRegistrosAvicolasDto } from './dto/avicola.dto';

interface AuthRequest { user: { id: number }; organizacionId: number; }

@UseGuards(JwtAuthGuard, DemoGuard, OrganizationGuard)
@Controller('avicola')
export class AvicolaController {
  constructor(private readonly service: AvicolaService) {}

  @Get()
  findAll(@Request() req: AuthRequest) { return this.service.findAll(req.user.id, req.organizacionId); }

  @Get('resumen')
  resumen(@Request() req: AuthRequest) { return this.service.resumen(req.user.id, req.organizacionId); }

  @Post('galpones/importar')
  @Auditar('importar_galpones_avicolas', 'GalponAvicola')
  importarGalpones(@Body() dto: ImportarGalponesAvicolasDto, @Request() req: AuthRequest) { return this.service.importarGalpones(dto, req.user.id, req.organizacionId); }

  @Post('galpones')
  @Auditar('crear_galpon_avicola', 'GalponAvicola')
  createGalpon(@Body() dto: CreateGalponAvicolaDto, @Request() req: AuthRequest) { return this.service.createGalpon(dto, req.user.id, req.organizacionId); }

  @Post('galpones/:id/registros')
  @Auditar('registrar_control_avicola', 'RegistroAvicolaDiario')
  createRegistro(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateRegistroAvicolaDto, @Request() req: AuthRequest) { return this.service.createRegistro(id, dto, req.user.id, req.organizacionId); }

  @Post('registros/importar')
  @Auditar('importar_registros_avicolas', 'RegistroAvicolaDiario')
  importarRegistros(@Body() dto: ImportarRegistrosAvicolasDto, @Request() req: AuthRequest) { return this.service.importarRegistros(dto, req.user.id, req.organizacionId); }

  @Delete('registros/:id')
  @Auditar('eliminar_control_avicola', 'RegistroAvicolaDiario')
  removeRegistro(@Param('id', ParseIntPipe) id: number, @Request() req: AuthRequest) { return this.service.removeRegistro(id, req.user.id, req.organizacionId); }
}
