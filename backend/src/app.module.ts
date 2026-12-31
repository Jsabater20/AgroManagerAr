import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { ImportRequestsModule } from './imports/import-requests.module';
import { ImportRelationsController } from './imports/import-relations.controller';
import { AgriculturalImportController } from './imports/agricultural-import.controller';
import { AgriculturalImportService } from './imports/agricultural-import.service';
import { LivestockImportController } from './imports/livestock-import.controller';
import { OperationalImportController } from './imports/operational-import.controller';
import { AuthModule } from './auth/auth.module';
import { CamposModule } from './campos/campos.module';
import { CultivosModule } from './cultivos/cultivos.module';
import { SiembrasModule } from './siembras/siembras.module';
import { InsumosModule } from './insumos/insumos.module';
import { GanadoModule } from './ganado/ganado.module';
import { TareasModule } from './tareas/tareas.module';
import { FinanzasModule } from './finanzas/finanzas.module';
import { CampaniasModule } from './campanias/campanias.module';
import { MaquinariasModule } from './maquinarias/maquinarias.module';
import { AiModule } from './ai/ai.module';
import { PlanModule } from './plan/plan.module';
import { UsersModule } from './users/users.module';
import { DemoModule } from './demo/demo.module';
import { UbicacionModule } from './ubicacion/ubicacion.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { PermissionsModule } from './permissions/permissions.module';
import { AuditModule } from './audit/audit.module';
import { MailerModule } from './mailer/mailer.module';
import { AuditInterceptor } from './audit/interceptors/audit.interceptor';
import { RecursosModule } from './recursos/recursos.module';
import { ActividadesModule } from './actividades/actividades.module';
import { AnaliticaModule } from './analitica/analitica.module';
import { NotificacionesModule } from './notificaciones/notificaciones.module';
import { EvidenciasModule } from './evidencias/evidencias.module';
import { EmpresasModule } from './empresas/empresas.module';
import { ReferidosModule } from './referidos/referidos.module';
import { FrutihorticulturaModule } from './frutihorticultura/frutihorticultura.module';
import { TamboModule } from './tambo/tambo.module';
import { AvicolaModule } from './avicola/avicola.module';
import { YerbaModule } from './yerba/yerba.module';
import { CalculosModule } from './calculos/calculos.module';
import { CostosProductivosModule } from './costos-productivos/costos-productivos.module';
import { AlertasModule } from './alertas/alertas.module';
import { ReportesModule } from './reportes/reportes.module';
import { PromocionesModule } from './promociones/promociones.module';
import { ClimaModule } from './clima/clima.module';
import { NovedadesModule } from './novedades/novedades.module';
import { AgroManagerDigitalModule } from './agromanager-digital/agromanager-digital.module';

@Module({
  imports: [
    // SentryModule.forRoot(), // disabled for diagnostics
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        name: 'global',
        ttl: 60000,
        limit: 100,
      },
    ]),
    ScheduleModule.forRoot(),
    PrismaModule,
    ImportRequestsModule,
    AuthModule,
    PlanModule,
    UsersModule,
    DemoModule,
    CamposModule,
    CultivosModule,
    SiembrasModule,
    InsumosModule,
    GanadoModule,
    TareasModule,
    FinanzasModule,
    CampaniasModule,
    MaquinariasModule,
    AiModule,
    UbicacionModule,
    OrganizationsModule,
    RecursosModule,
    PermissionsModule,
    AuditModule,
    MailerModule,
    ActividadesModule,
    AnaliticaModule,
    NotificacionesModule,
    EvidenciasModule,
    EmpresasModule,
    ReferidosModule,
    FrutihorticulturaModule,
    TamboModule,
    AvicolaModule,
    YerbaModule,
    CalculosModule,
    CostosProductivosModule,
    AlertasModule,
    ReportesModule,
    PromocionesModule,
    ClimaModule,
    NovedadesModule,
    AgroManagerDigitalModule,
  ],
  controllers: [AppController, ImportRelationsController,AgriculturalImportController,LivestockImportController,OperationalImportController],
  providers: [
    AppService,
    AgriculturalImportService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
    // { provide: APP_FILTER, useClass: SentryGlobalFilter }, // disabled for diagnostics
  ],
})
export class AppModule {}
