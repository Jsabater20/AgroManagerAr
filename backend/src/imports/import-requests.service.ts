import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IMPORT_TRANSACTION_OPTIONS } from '../common/import-options';
import { captureImport } from './import-manifest';

export function canonicalImport(value: unknown): string {
  if (Array.isArray(value)) return '['+value.map(canonicalImport).join(',')+']';
  if (value && typeof value==='object') return '{'+Object.entries(value).filter(([,item])=>item!==undefined).sort(([first],[second])=>first.localeCompare(second)).map(([key,item])=>JSON.stringify(key)+':'+canonicalImport(item)).join(',')+'}';
  return JSON.stringify(value);
}
@Injectable()
export class ImportRequestsService {
  constructor(private readonly prisma: PrismaService) {}
  async run<Result>(org: number, user: number, module: string, key: string, payload: unknown, execute: (tx: Prisma.TransactionClient)=>Promise<Result>): Promise<Result> {
    const { origenImportacion, ...content } = payload as Record<string, unknown>;
    const hash=createHash('sha256').update(canonicalImport(content)).digest('hex');
    return this.prisma.$transaction(async tx=>{
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(814231, ${org}::integer)`;
      const where={organizacionId_usuarioId_modulo_clave:{organizacionId:org,usuarioId:user,modulo:module,clave:key}};
      const existing=await tx.importacionConfirmada.findUnique({where});
      if(existing) {
        if(existing.revertidaAt) throw new ConflictException({code:'IMPORTACION_REVERTIDA',message:'Esta importación fue revertida. Revisá los datos y confirmá una carga nueva si querés volver a importarlos.'});
        if(existing.huella!==hash) throw new ConflictException('Esta confirmación ya se usó con otros datos. Revisá la planilla y confirmá de nuevo.');
        return existing.resultado as Result;
      }
      const {result,manifest}=await captureImport(tx,module,execute);
      const json=JSON.parse(JSON.stringify(result)) as Prisma.InputJsonValue;
      const count = (result as any)?.importados ?? (result as any)?.importadas;
      if (origenImportacion && typeof count === 'number') {
        const source = origenImportacion as { filasLeidas: number; filasExcluidas: number };
        if (source.filasLeidas - source.filasExcluidas !== count) throw new BadRequestException('El resumen de filas no coincide con los registros confirmados. Revisá la selección antes de importar.');
      }
      await tx.importacionConfirmada.create({data:{organizacionId:org,usuarioId:user,modulo:module,clave:key,huella:hash,resultado:json,
        ...(manifest?{trazabilidad:JSON.parse(JSON.stringify(manifest))}:{}),
        ...(origenImportacion?{origen:origenImportacion as Prisma.InputJsonValue}:{}),
        cantidad:typeof count==='number'?count:null,
      }});
      return result;
    },IMPORT_TRANSACTION_OPTIONS);
  }
}
