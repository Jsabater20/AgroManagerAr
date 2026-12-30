import {
  Body,
  Controller,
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
import { Auditar } from '../audit/decorators/audit.decorator';
import { FrutihorticulturaService } from './frutihorticultura.service';
import {
  CreateCosechaFrutihorticolaDto,
  CreateCultivoFrutihorticolaDto,
  UpdateCultivoFrutihorticolaDto,
  ImportarCultivosFrutihorticolasDto,
  ImportarCosechasFrutihorticolasDto,
} from './dto/frutihorticultura.dto';

interface AuthRequest {
  user: { id: number };
  organizacionId: number;
}

@UseGuards(JwtAuthGuard, DemoGuard, OrganizationGuard)
@Controller('frutihorticultura')
export class FrutihorticulturaController {
  constructor(private readonly service: FrutihorticulturaService) {}

  @Get()
  findAll(@Request() req: AuthRequest) {
    return this.service.findAll(req.user.id, req.organizacionId);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Request() req: AuthRequest) {
    return this.service.findOne(id, req.user.id, req.organizacionId);
  }

  @Post()
  @Auditar('crear_cultivo_frutihorticola', 'CultivoFrutihorticola')
  create(@Body() dto: CreateCultivoFrutihorticolaDto, @Request() req: AuthRequest) {
    return this.service.create(dto, req.user.id, req.organizacionId);
  }

  @Post('importar')
  @Auditar('importar_cultivos_frutihorticolas', 'CultivoFrutihorticola')
  importar(@Body() dto: ImportarCultivosFrutihorticolasDto, @Request() req: AuthRequest) { return this.service.importarCultivos(dto, req.user.id, req.organizacionId); }

  @Post('cosechas/importar')
  @Auditar('importar_cosechas_frutihorticolas', 'CosechaFrutihorticola')
  importarCosechas(@Body() dto: ImportarCosechasFrutihorticolasDto, @Request() req: AuthRequest) { return this.service.importarCosechas(dto, req.user.id, req.organizacionId); }

  @Patch(':id')
  @Auditar('actualizar_cultivo_frutihorticola', 'CultivoFrutihorticola')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCultivoFrutihorticolaDto,
    @Request() req: AuthRequest,
  ) {
    return this.service.update(id, dto, req.user.id, req.organizacionId);
  }

  @Post(':id/cosechas')
  @Auditar('registrar_cosecha_frutihorticola', 'CosechaFrutihorticola')
  addCosecha(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateCosechaFrutihorticolaDto,
    @Request() req: AuthRequest,
  ) {
    return this.service.addCosecha(id, dto, req.user.id, req.organizacionId);
  }
}
