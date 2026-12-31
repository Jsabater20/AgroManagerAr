import { Body, Controller, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { Auditar } from '../audit/decorators/audit.decorator';
import { AgriculturalImportService } from './agricultural-import.service';
import { ImportCamposDto, ImportCampaniasDto, ImportHistoricalSiembrasDto, ImportLotesDto } from './agricultural-import.dto';
type ImportRequest={user:{id:number};organizacionId:number};
@Controller('importaciones/agricultura')
@UseGuards(JwtAuthGuard,DemoGuard,OrganizationGuard)
export class AgriculturalImportController {
  constructor(private readonly service:AgriculturalImportService) {}
  @Post('campos') @Auditar('importar_campos','Campo')
  fields(@Request() req:ImportRequest,@Body() dto:ImportCamposDto){return this.service.fields(req.user.id,req.organizacionId,dto);}
  @Post('lotes') @Auditar('importar_lotes','Lote')
  lots(@Request() req:ImportRequest,@Body() dto:ImportLotesDto){return this.service.lots(req.user.id,req.organizacionId,dto);}
  @Post('campanias') @Auditar('importar_campanias','Campania')
  campaigns(@Request() req:ImportRequest,@Body() dto:ImportCampaniasDto){return this.service.campaigns(req.user.id,req.organizacionId,dto);}
  @Post('siembras-historicas') @Auditar('importar_siembras_historicas','Siembra')
  historical(@Request() req:ImportRequest,@Body() dto:ImportHistoricalSiembrasDto){return this.service.historical(req.user.id,req.organizacionId,dto);}
}
