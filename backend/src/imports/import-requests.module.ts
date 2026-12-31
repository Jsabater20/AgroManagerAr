import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ImportRequestsService } from './import-requests.service';
import { ImportHistoryService } from './import-history.service';
import { ImportHistoryController } from './import-history.controller';
import { PlanModule } from '../plan/plan.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { ImportQuotaController } from './import-quota.controller';
import { ImportQuotaService } from './import-quota.service';

@Global()
@Module({imports:[PrismaModule,PlanModule,OrganizationsModule],controllers:[ImportHistoryController,ImportQuotaController],providers:[ImportRequestsService,ImportHistoryService,ImportQuotaService],exports:[ImportRequestsService]})
export class ImportRequestsModule {}
