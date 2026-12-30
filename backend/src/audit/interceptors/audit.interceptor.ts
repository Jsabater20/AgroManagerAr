import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Reflector } from '@nestjs/core';
import { AuditService, AuditLogData } from '../audit.service';
import { AUDIT_KEY, AuditMetadata } from '../decorators/audit.decorator';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private reflector: Reflector,
    private auditService: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const metadata = this.reflector.get<AuditMetadata>(
      AUDIT_KEY,
      context.getHandler(),
    );

    if (!metadata) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const usuarioId = request.user?.id ?? request.user?.sub;
    if (!usuarioId) {
      return next.handle();
    }
    const rawOrganizacionId = request.organizacionId ?? request.query?.organizacionId;
    const organizacionId = rawOrganizacionId ? parseInt(String(rawOrganizacionId), 10) : undefined;
    const { ipAddress, userAgent } = this.auditService.extraerMetadatos(request);

    return next.handle().pipe(
      tap(async (response) => {
        try {
          const logData: AuditLogData = {
            usuarioId,
            organizacionId: Number.isNaN(organizacionId) ? undefined : organizacionId,
            accion: metadata.accion,
            entidad: metadata.entidad,
            entidadId: Number.isSafeInteger(response?.id) ? response.id : null,
            cambios: response,
            ipAddress,
            userAgent,
          };

          await this.auditService.registrar(logData);
        } catch (error) {
          console.error('Error en audit interceptor:', error);
        }
      }),
    );
  }
}
