import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { Auditar } from '../audit/decorators/audit.decorator';
import { TamboService } from './tambo.service';
import { CreateRegistroOrdeneDto, ImportarOrdenesDto } from './dto/tambo.dto';

interface AuthRequest {
  user: { id: number };
  organizacionId: number;
}

@UseGuards(JwtAuthGuard, DemoGuard, OrganizationGuard)
@Controller('tambo')
export class TamboController {
  constructor(private readonly service: TamboService) {}

  @Get()
  findAll(@Request() req: AuthRequest) {
    return this.service.findAll(req.user.id, req.organizacionId);
  }

  @Get('resumen')
  resumen(@Request() req: AuthRequest) {
    return this.service.resumen(req.user.id, req.organizacionId);
  }

  @Post('importar')
  @Auditar('importar_registros_ordene', 'RegistroOrdene')
  importar(@Body() dto: ImportarOrdenesDto, @Request() req: AuthRequest) {
    return this.service.importar(dto, req.user.id, req.organizacionId);
  }

  @Post()
  @Auditar('registrar_ordene', 'RegistroOrdene')
  create(@Body() dto: CreateRegistroOrdeneDto, @Request() req: AuthRequest) {
    return this.service.create(dto, req.user.id, req.organizacionId);
  }

  @Delete(':id')
  @Auditar('eliminar_ordene', 'RegistroOrdene')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: AuthRequest) {
    return this.service.remove(id, req.user.id, req.organizacionId);
  }
}
