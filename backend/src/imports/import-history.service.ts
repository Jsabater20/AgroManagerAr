import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IMPORT_TRANSACTION_OPTIONS } from '../common/import-options';
import { canonicalImport } from './import-requests.service';
import { delegateName, importModules, ImportManifest, ImportModule, modelDefinitions, moduleKey, scalarSnapshot } from './import-manifest';

const resourceTypes: Record<string, string> = { LoteGanadero:'LOTE_GANADERO', Campo:'CAMPO', Lote:'LOTE', Campania:'CAMPANIA', Animal: 'ANIMAL', Maquinaria: 'MAQUINARIA', Siembra: 'SIEMBRA', Insumo: 'INSUMO', TareaRural: 'TAREA' };
const ownershipParents: Record<string, string[]> = { CostoProductivo:['Campo','Lote','Siembra','Campania','Maquinaria','ActividadMiembro','MovimientoFinanciero'],RegistroPrecipitacion:['Campo','Lote'], RegistroPeso:['Animal'],Prenez:['Animal'],RegistroLoteGanadero:['LoteGanadero'],Lote:['Campo'], Siembra: ['Lote', 'Campo'], Cosecha: ['Siembra', 'Lote', 'Campo'], AplicacionInsumo: ['Siembra', 'Lote', 'Campo', 'Insumo'], CosechaFrutihorticola: ['CultivoFrutihorticola'], CosechaYerba: ['CuadroYerba'], MantenimientoMaquinaria: ['Maquinaria'], GastoMaquinaria: ['Maquinaria'] };
const repository = (tx: Prisma.TransactionClient, model: string): any => tx[delegateName(model) as keyof Prisma.TransactionClient];
const prefixFilter = (key: ImportModule): Prisma.ImportacionConfirmadaWhereInput => key === 'MANTENIMIENTOS' || key === 'GASTOS_MAQUINARIA' ? { modulo: { startsWith: key + '_' } } : { modulo: key };
const snapshotToken = (id: string, manifest: unknown) => createHash('sha256').update(id + ':' + canonicalImport(manifest)).digest('hex');

function rowScope(model: string, organizacionId: number): Record<string, unknown> {
  if(model==='RegistroPeso'||model==='Prenez')return {animal:{organizacionId}};
  if(model==='RegistroLoteGanadero')return {loteGanadero:{organizacionId}};
  if(model==='Lote')return {campo:{organizacionId}};
  if (model === 'Siembra') return { lote: { campo: { organizacionId } } };
  if (model === 'Cosecha' || model === 'AplicacionInsumo') return { siembra: { lote: { campo: { organizacionId } } }, ...(model === 'AplicacionInsumo' ? { insumo: { organizacionId } } : {}) };
  if (model === 'CosechaFrutihorticola') return { cultivo: { organizacionId } };
  if (model === 'CosechaYerba') return { cuadro: { organizacionId } };
  if (model === 'MantenimientoMaquinaria' || model === 'GastoMaquinaria') return { maquinaria: { organizacionId } };
  return { organizacionId };
}

@Injectable()
export class ImportHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  private async scope(user: number, org: number, tx: Prisma.TransactionClient = this.prisma) {
    const organization = await tx.organizacion.findUnique({ where: { id: org }, select: { propietarioId: true } });
    if (!organization) throw new NotFoundException('Establecimiento no encontrado.');
    if (organization.propietarioId === user) return { owner: true, where: { organizacionId: org } as Prisma.ImportacionConfirmadaWhereInput };
    const member = await tx.usuarioOrganizacion.findUnique({ where: { usuarioId_organizacionId: { usuarioId: user, organizacionId: org } }, select: { activo: true, VisibilidadModulo: { where: { activo: true }, select: { moduloNombre: true } } } });
    if (!member?.activo) throw new ForbiddenException('No tenés acceso al establecimiento.');
    const modules = member.VisibilidadModulo.map(item => item.moduloNombre);
    const allowed = Object.keys(importModules).filter(key => modules.includes(importModules[key as ImportModule].module)) as ImportModule[];
    return { owner: false, where: { organizacionId: org, usuarioId: user, OR: allowed.map(prefixFilter) } as Prisma.ImportacionConfirmadaWhereInput };
  }

  async list(user: number, org: number, page = 1, filter?: ImportModule) {
    const access = await this.scope(user, org);
    const where: Prisma.ImportacionConfirmadaWhereInput = { AND: [access.where, ...(filter ? [prefixFilter(filter)] : [])] };
    const [total, rows] = await Promise.all([
      this.prisma.importacionConfirmada.count({ where }),
      this.prisma.importacionConfirmada.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 20, take: 20, select: { id: true, modulo: true, origen: true, cantidad: true, createdAt: true, revertidaAt: true, revertidaPorNombre: true, motivoReversion: true, usuario: { select: { nombre: true } } } }),
    ]);
    return { total, page, pages: Math.ceil(total / 20), esOwner: access.owner, items: rows.map(row => ({ ...row, seccion: importModules[moduleKey(row.modulo)!]?.label ?? 'Importación anterior' })) };
  }

  async detail(id: string, user: number, org: number) {
    const access = await this.scope(user, org);
    const receipt = await this.prisma.importacionConfirmada.findFirst({ where: { AND: [access.where, { id }] } });
    if (!receipt) throw new NotFoundException('Importación no encontrada.');
    const manifest = receipt.trazabilidad as unknown as ImportManifest | null;
    return { id, cantidad: receipt.cantidad, origen: receipt.origen, createdAt: receipt.createdAt, revertidaAt: receipt.revertidaAt, revertidaPorNombre: receipt.revertidaPorNombre, motivoReversion: receipt.motivoReversion,
      seccion: importModules[moduleKey(receipt.modulo)!]?.label ?? 'Importación anterior', esOwner: access.owner,
      registros: access.owner && Array.isArray(manifest?.creados) ? manifest.creados.map(row => ({ modelo: row.modelo, id: row.id, nombre: String(row.datos.nombre ?? row.datos.titulo ?? row.datos.concepto ?? 'Registro'), caravana: row.datos.caravana ?? null })) : [],
      aviso: access.owner ? 'La reversión exige una revisión actual antes de confirmar.' : 'Solo el owner puede revisar los registros y autorizar una reversión.',
    };
  }

  private parseManifest(receipt: { modulo: string; trazabilidad: unknown; cantidad: number | null }): { manifest?: ImportManifest; reasons: string[] } {
    const key = moduleKey(receipt.modulo);
    const expected = key ? importModules[key].model : '';
    const manifest = receipt.trazabilidad as ImportManifest | null;
    if (!expected || !manifest || manifest.version !== 1) return { reasons: ['Esta carga no tiene trazabilidad reversible. Las cargas anteriores y la preparación de destinos se gestionan desde sus secciones.'] };
    if (manifest.incompatible || !Array.isArray(manifest.creados) || !Array.isArray(manifest.modificados)) return { reasons: ['La operación contiene cambios que requieren una revisión manual.'] };
    if (manifest.modificados.length) return { reasons: ['La importación modificó datos preexistentes, como el horómetro de una máquina. No se restaurarán ni se borrarán automáticamente.'] };
    if (!manifest.creados.length || manifest.creados.length > 500 || receipt.cantidad !== manifest.creados.length || new Set(manifest.creados.map(row => row.id)).size !== manifest.creados.length || manifest.creados.some(row => row.modelo !== expected || !Number.isSafeInteger(row.id) || row.id <= 0 || row.datos?.id !== row.id)) return { reasons: ['No se puede verificar completamente qué registros creó esta carga.'] };
    return { manifest, reasons: [] };
  }

  private logicalLinks(model: string) {
    const resource = resourceTypes[model];
    if (!resource) return [];
    return modelDefinitions.flatMap(definition => {
      if (!definition.fields.some(field => field.name === 'recursoId')) return [];
      const discriminator = definition.fields.find(field => ['recursoTipo', 'tipoRecurso'].includes(field.name));
      if (!discriminator) return [];
      if (discriminator.kind === 'enum' && !Prisma.dmmf.datamodel.enums.find(item => item.name === discriminator.type)?.values.some(value => value.name === resource)) return [];
      return [{ model: definition.name, field: discriminator.name, resource, text: discriminator.kind !== 'enum' }];
    });
  }

  private relatedModels(model: string) {
    return modelDefinitions.flatMap(definition => definition.fields.filter(field => field.kind === 'object' && field.type === model && field.relationFromFields?.length).map(field => ({ definition, field })));
  }

  private async review(tx: Prisma.TransactionClient, receipt: any) {
    if (receipt.revertidaAt) return { permitido: false, motivos: ['Esta importación ya fue revertida.'], total: receipt.cantidad ?? 0 };
    const parsed = this.parseManifest(receipt);
    if (!parsed.manifest) return { permitido: false, motivos: parsed.reasons, total: receipt.cantidad ?? 0 };
    const rows = parsed.manifest.creados;
    const model = rows[0].modelo;
    const ids = rows.map(row => row.id);
    const current: Record<string, unknown>[] = await repository(tx, model).findMany({ where: { id: { in: ids }, ...rowScope(model, receipt.organizacionId) } });
    const reasons: string[] = [];
    if (current.length !== rows.length) reasons.push('Hay registros eliminados, movidos o fuera de este establecimiento. No se hará una reversión parcial.');
    const currentById = new Map(current.map(row => [row.id, row]));
    for (const row of rows) {
      const value = currentById.get(row.id);
      if (value && canonicalImport(scalarSnapshot(model, value)) !== canonicalImport(row.datos)) reasons.push(`El registro #${row.id} fue modificado después de la importación.`);
    }
    for (const { definition, field } of this.relatedModels(model)) {
      const clauses = rows.map(row => Object.fromEntries(field.relationFromFields!.map((foreign, index) => [foreign, row.datos[field.relationToFields![index]]])));
      if (await repository(tx, definition.name).count({ where: { OR: clauses } })) reasons.push(`Existen datos vinculados en ${definition.name}. Conservá esos registros y revisá las relaciones primero.`);
    }
    for (const link of this.logicalLinks(model)) {
      if (await repository(tx, link.model).count({ where: { recursoId: { in: ids }, [link.field]: link.text ? { in: [link.resource, model, ...(model === 'TareaRural' ? ['TAREA_RURAL'] : [])], mode: 'insensitive' } : link.resource } })) reasons.push(`Existen asignaciones, actividades o evidencias vinculadas en ${link.model}.`);
    }
    return { permitido: reasons.length === 0, motivos: reasons.slice(0, 30), totalMotivos: reasons.length, total: rows.length, token: snapshotToken(receipt.id, parsed.manifest) };
  }

  async preview(id: string, user: number, org: number) {
    const access = await this.scope(user, org);
    if (!access.owner) throw new ForbiddenException('Solo el owner puede autorizar una reversión.');
    const receipt = await this.prisma.importacionConfirmada.findFirst({ where: { id, organizacionId: org } });
    if (!receipt) throw new NotFoundException('Importación no encontrada.');
    return this.review(this.prisma, receipt);
  }

  async reverse(id: string, user: number, org: number, confirmation: { confirmarId: string; token: string; motivo: string }) {
    if (confirmation.confirmarId !== id) throw new ConflictException('Confirmá la importación que estás revisando.');
    return this.prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(814231, ${org}::integer)`;
      await tx.$executeRaw`SELECT "id" FROM "Organizacion" WHERE "id" = ${org} FOR SHARE`;
      const access = await this.scope(user, org, tx);
      if (!access.owner) throw new ForbiddenException('Solo el owner puede revertir importaciones.');
      const receipt = await tx.importacionConfirmada.findFirst({ where: { id, organizacionId: org } });
      if (!receipt) throw new NotFoundException('Importación no encontrada.');
      if (receipt.revertidaAt) return { id, revertidaAt: receipt.revertidaAt, eliminados: receipt.cantidad, confirmacion: receipt.clave, yaRevertida: true };
      const parsed = this.parseManifest(receipt);
      if (!parsed.manifest) throw new ConflictException(parsed.reasons.join(' '));
      if (confirmation.token !== snapshotToken(id, parsed.manifest)) throw new ConflictException('Volvé a revisar la importación antes de confirmar.');
      const model = parsed.manifest.creados[0].modelo;
      const models = [...new Set([model, ...(ownershipParents[model] ?? []), ...this.relatedModels(model).map(item => item.definition.name), ...this.logicalLinks(model).map(item => item.model)])].sort();
      const tables = models.map(name => modelDefinitions.find(item => item.name === name)!).map(definition => Prisma.raw('"' + (definition.dbName ?? definition.name).replace(/"/g, '""') + '"'));
      await tx.$executeRaw(Prisma.sql`SET LOCAL lock_timeout = '5s'`);
      await tx.$executeRaw(Prisma.sql`LOCK TABLE ${Prisma.join(tables)} IN SHARE ROW EXCLUSIVE MODE`);
      const review = await this.review(tx, receipt);
      if (!review.permitido) throw new ConflictException(review.motivos.join(' '));
      const deleted = await repository(tx, model).deleteMany({ where: { id: { in: parsed.manifest.creados.map(row => row.id) }, ...rowScope(model, org) } });
      if (deleted.count !== parsed.manifest.creados.length) throw new ConflictException('Los registros cambiaron. No se completó la reversión.');
      const actor = await tx.usuario.findUnique({ where: { id: user }, select: { nombre: true } });
      const result = await tx.importacionConfirmada.update({ where: { id }, data: { revertidaAt: new Date(), revertidaPorId: user, revertidaPorNombre: actor?.nombre ?? 'Owner', motivoReversion: confirmation.motivo.trim() } });
      return { id, revertidaAt: result.revertidaAt, eliminados: deleted.count, confirmacion: receipt.clave, yaRevertida: false };
    }, IMPORT_TRANSACTION_OPTIONS);
  }
}
