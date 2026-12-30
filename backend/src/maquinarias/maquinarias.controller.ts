import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { MaquinariasService } from './maquinarias.service';
import { PlanService } from '../plan/plan.service';
import {
  CreateGastoDto,
  CreateMaquinariaDto,
  CreateMantenimientoDto,
  ImportarMaquinariasDto,
  ImportarMantenimientosDto,
  ImportarGastosMaquinariaDto,
  UpdateMaquinariaDto,
} from './dto/maquinarias.dto';
import { Auditar } from '../audit/decorators/audit.decorator';

interface AuthRequest {
  user: { id: number; usuarioOrganizacionId?: number };
  organizacionId: number;
}

@UseGuards(JwtAuthGuard, OrganizationGuard)
@Controller('maquinarias')
export class MaquinariasController {
  constructor(
    private readonly maquinariasService: MaquinariasService,
    private readonly planService: PlanService,
  ) {}

  @Get()
  findAll(@Request() req: AuthRequest) {
    return this.maquinariasService.findAll(
      req.user.id,
      req.organizacionId,
      req.user.usuarioOrganizacionId,
    );
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Request() req: AuthRequest) {
    return this.maquinariasService.findOne(id, req.user.id, req.organizacionId);
  }

  @UseGuards(DemoGuard)
  @Post()
  @Auditar('crear_maquinaria', 'Maquinaria')
  async create(@Request() req: AuthRequest, @Body() dto: CreateMaquinariaDto) {
    await this.planService.checkMaquinariasLimit(req.organizacionId);
    return this.maquinariasService.create(
      req.user.id,
      req.organizacionId,
      dto,
    );
  }

  @UseGuards(DemoGuard)
  @Post('importar')
  @Auditar('importar_maquinarias', 'Maquinaria')
  async importar(@Request() req: AuthRequest, @Body() dto: ImportarMaquinariasDto) {
    if (!dto.idempotencyKey) await this.planService.checkMaquinariasBatchLimit(req.organizacionId, dto.maquinarias.length);
    return this.maquinariasService.importar(req.user.id, req.organizacionId, dto);
  }

  @UseGuards(DemoGuard)
  @Patch(':id')
  @Auditar('modificar_maquinaria', 'Maquinaria')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthRequest,
    @Body() dto: UpdateMaquinariaDto,
  ) {
    return this.maquinariasService.update(
      id,
      req.user.id,
      req.organizacionId,
      dto,
    );
  }

  @UseGuards(DemoGuard)
  @Delete(':id')
  @Auditar('eliminar_maquinaria', 'Maquinaria')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: AuthRequest) {
    return this.maquinariasService.remove(
      id,
      req.user.id,
      req.organizacionId,
    );
  }

  // ── Mantenimientos ────────────────────────────────────────────────────────

  @UseGuards(DemoGuard)
  @Post(':id/mantenimientos')

  @Auditar('crear_mantenimiento', 'MantenimientoMaquinaria')
  addMantenimiento(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthRequest,
    @Body() dto: CreateMantenimientoDto,
  ) {
    return this.maquinariasService.addMantenimiento(
      id,
      req.user.id,
      req.organizacionId,
      dto,
    );
  }

  @UseGuards(DemoGuard)
  @Post(':id/mantenimientos/importar')
  @Auditar('importar_mantenimientos', 'MantenimientoMaquinaria')
  importarMantenimientos(@Param('id', ParseIntPipe) id: number, @Request() req: AuthRequest, @Body() dto: ImportarMantenimientosDto) {
    return this.maquinariasService.importarMantenimientos(id, req.user.id, req.organizacionId, dto);
  }

  @UseGuards(DemoGuard)
  @Post(':id/gastos/importar')
  @Auditar('importar_gastos_maquinaria', 'GastoMaquinaria')
  importarGastos(@Param('id', ParseIntPipe) id: number, @Request() req: AuthRequest, @Body() dto: ImportarGastosMaquinariaDto) {
    return this.maquinariasService.importarGastos(id, req.user.id, req.organizacionId, dto);
  }

  @UseGuards(DemoGuard)
  @Delete(':id/mantenimientos/:mantenimientoId')
  @Auditar('eliminar_mantenimiento', 'MantenimientoMaquinaria')
  removeMantenimiento(
    @Param('id', ParseIntPipe) id: number,
    @Param('mantenimientoId', ParseIntPipe) mantenimientoId: number,
    @Request() req: AuthRequest,
  ) {
    return this.maquinariasService.removeMantenimiento(
      id,
      mantenimientoId,
      req.user.id,
      req.organizacionId,
    );
  }

  // ── Gastos ────────────────────────────────────────────────────────────────

  @UseGuards(DemoGuard)
  @Post(':id/gastos')
  @Auditar('crear_gasto_maquinaria', 'GastoMaquinaria')
  addGasto(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthRequest,
    @Body() dto: CreateGastoDto,
  ) {
    return this.maquinariasService.addGasto(
      id,
      req.user.id,
      req.organizacionId,
      dto,
    );
  }

  @UseGuards(DemoGuard)
  @Delete(':id/gastos/:gastoId')
  @Auditar('eliminar_gasto_maquinaria', 'GastoMaquinaria')
  removeGasto(
    @Param('id', ParseIntPipe) id: number,
    @Param('gastoId', ParseIntPipe) gastoId: number,
    @Request() req: AuthRequest,
  ) {
    return this.maquinariasService.removeGasto(
      id,
      gastoId,
      req.user.id,
      req.organizacionId,
    );
  }
}
