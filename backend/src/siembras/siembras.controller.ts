import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SiembrasService } from './siembras.service';
import {
  CreateSiembraDto,
  UpdateSiembraDto,
  CreateCosechaDto,
  CreateAplicacionDto,
  ImportarSiembrasDto,
  ImportarCosechasDto,
  ImportarAplicacionesDto,
} from './dto/siembras.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { Auditar } from '../audit/decorators/audit.decorator';

interface AuthRequest {
  user: { id: number };
  organizacionId: number;
}

@UseGuards(JwtAuthGuard, DemoGuard, OrganizationGuard)
@Controller('siembras')
export class SiembrasController {
  constructor(private siembrasService: SiembrasService) {}

  @Get()
  @Post('importar')
  @Auditar('importar_siembras', 'Siembra')
  importar(@Body() dto: ImportarSiembrasDto, @Request() req: AuthRequest) {
    return this.siembrasService.importar(dto, req.user.id, req.organizacionId);
  }

  @Get()
  findAll(@Request() req: AuthRequest) {
    return this.siembrasService.findAll(req.user.id, req.organizacionId);
  }

  @Get('lotes/disponibles')
  listAvailableLotes(@Request() req: AuthRequest) {
    return this.siembrasService.listAvailableLotes(
      req.user.id,
      req.organizacionId,
    );
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Request() req: AuthRequest) {
    return this.siembrasService.findOne(id, req.user.id, req.organizacionId);
  }

  @Post()
  @Auditar('registrar_siembra', 'Siembra')
  create(@Body() dto: CreateSiembraDto, @Request() req: AuthRequest) {
    return this.siembrasService.create(dto, req.user.id, req.organizacionId);
  }

  @Patch(':id')
  @Auditar('actualizar_siembra', 'Siembra')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSiembraDto,
    @Request() req: AuthRequest,
  ) {
    return this.siembrasService.update(
      id,
      dto,
      req.user.id,
      req.organizacionId,
    );
  }

  @Post(':id/cosechas')
  @Auditar('registrar_cosecha', 'Cosecha')
  addCosecha(
    @Param('id', ParseIntPipe) siembraId: number,
    @Body() dto: CreateCosechaDto,
    @Request() req: AuthRequest,
  ) {
    return this.siembrasService.addCosecha(
      siembraId,
      dto,
      req.user.id,
      req.organizacionId,
    );
  }

  @Post('cosechas/importar')
  @Auditar('importar_cosechas', 'Cosecha')
  importarCosechas(@Body() dto: ImportarCosechasDto, @Request() req: AuthRequest) {
    return this.siembrasService.importarCosechas(dto, req.user.id, req.organizacionId);
  }

  @Post(':id/aplicaciones')
  @Auditar('registrar_aplicacion_insumo', 'AplicacionInsumo')
  addAplicacion(
    @Param('id', ParseIntPipe) siembraId: number,
    @Body() dto: CreateAplicacionDto,
    @Request() req: AuthRequest,
  ) {
    return this.siembrasService.addAplicacion(
      siembraId,
      dto,
      req.user.id,
      req.organizacionId,
    );
  }

  @Post('aplicaciones/importar')
  @Auditar('importar_aplicaciones_insumo', 'AplicacionInsumo')
  importarAplicaciones(@Body() dto: ImportarAplicacionesDto, @Request() req: AuthRequest) {
    return this.siembrasService.importarAplicaciones(dto, req.user.id, req.organizacionId);
  }
}
