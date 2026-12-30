import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ImportRequestsService } from './import-requests.service';
import { ImportHistoryService } from './import-history.service';
import { ImportHistoryController } from './import-history.controller';

@Global()
@Module({imports:[PrismaModule],controllers:[ImportHistoryController],providers:[ImportRequestsService,ImportHistoryService],exports:[ImportRequestsService]})
export class ImportRequestsModule {}
