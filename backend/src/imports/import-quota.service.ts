import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PlanService } from '../plan/plan.service';
import { MemberAccessService } from '../organizations/member-access.service';

export const quotaModules = {
  lluvias:'Clima',trabajos:'Tareas','costos-estimados':'Finanzas','costos-reales':'Finanzas',
  'lotes-ganaderos':'Ganadería',pesajes:'Ganadería',preneces:'Ganadería','controles-ganaderos':'Ganadería',
  campos:'Campos',lotes:'Campos',campanias:'Siembras','siembras-historicas':'Siembras',
  animales: 'Ganadería', maquinarias: 'Maquinarias', insumos: 'Insumos', finanzas: 'Finanzas', tambo: 'Ganadería', galpones: 'Ganadería', 'registros-avicolas': 'Ganadería', siembras: 'Siembras', cosechas: 'Siembras', aplicaciones: 'Insumos', cultivos: 'Cultivos', cuadros: 'Cultivos', 'cosechas-fruti': 'Cultivos', 'cosechas-yerba': 'Cultivos', tareas: 'Tareas', mantenimientos: 'Maquinarias', 'gastos-maquinaria': 'Maquinarias',
} as const;
type QuotaInput = { modulo: keyof typeof quotaModules; cantidad: number; grupos: Array<{ destinoId: number; cantidad: number }>; activas?:number };
@Injectable()
export class ImportQuotaService {
  constructor(private readonly prisma: PrismaService, private readonly plan: PlanService, private readonly access: MemberAccessService) {}
  async preview(user: number, org: number, dto: QuotaInput) {
    const access = await this.access.requireModule(user, org, quotaModules[dto.modulo]);
    if(['lluvias','trabajos','costos-estimados','costos-reales'].includes(dto.modulo)&&!access.esOwner)throw new ForbiddenException('Solo el owner puede importar registros operativos y costos.');
    if(dto.modulo==='costos-estimados'||dto.modulo==='costos-reales')await this.plan.checkProAccess(org,'Los costos productivos');
    if(dto.modulo==='trabajos'&&(dto.activas===undefined||dto.activas>dto.cantidad))throw new BadRequestException('Revisá los estados de los trabajos antes de verificar el cupo.');
    if(['lotes-ganaderos','pesajes','preneces','controles-ganaderos'].includes(dto.modulo)&&!access.esOwner)throw new ForbiddenException('Solo el owner puede importar historiales ganaderos.');
    if(['campos','lotes','campanias','siembras-historicas'].includes(dto.modulo)&&!access.esOwner)throw new ForbiddenException('Solo el owner puede importar estructura e históricos.');
    const pro = await this.plan.isOrgPro(org);
    const limits = this.plan.getLimitesFree();
    const technical = dto.modulo === 'galpones' ? 100 : 500;
    const grouped = dto.modulo === 'cosechas-fruti' || dto.modulo === 'cosechas-yerba';
    if (grouped && (dto.grupos.reduce((sum, group) => sum + group.cantidad, 0) !== dto.cantidad || new Set(dto.grupos.map(group => group.destinoId)).size !== dto.grupos.length)) throw new BadRequestException('Revisá los destinos de las cosechas antes de verificar el cupo.');
    const capacities: Array<{ destinoId?: number; actuales: number; limite: number | null; disponibles: number | null; solicitados: number }> = [];
    if (grouped) {
      for (const group of dto.grupos) {
        const fruti = dto.modulo === 'cosechas-fruti';
        const parent = fruti ? await this.prisma.cultivoFrutihorticola.findFirst({ where: { id: group.destinoId, organizacionId: org }, select: { id: true, campoId: true } }) : await this.prisma.cuadroYerba.findFirst({ where: { id: group.destinoId, organizacionId: org }, select: { id: true, campoId: true } });
        if (!parent) throw new ForbiddenException('El destino no pertenece a este establecimiento.');
        if (!access.esOwner) await this.access.requireCampoParaModulo(user, org, parent.campoId, quotaModules[dto.modulo]);
        const actuales = fruti ? await this.prisma.cosechaFrutihorticola.count({ where: { cultivoId: parent.id } }) : await this.prisma.cosechaYerba.count({ where: { cuadroId: parent.id } });
        const limite = pro ? null : fruti ? limits.cosechasFrutihorticolasPorCultivo : limits.cosechasYerbaPorCuadro;
        capacities.push({ destinoId: parent.id, actuales, limite, disponibles: limite === null ? null : Math.max(0, limite - actuales), solicitados: group.cantidad });
      }
    } else {
      const definitions = {
        trabajos:['actividadMiembro',limits.actividadesActivas],
        campos:['campo',limits.campos],lotes:['lote',limits.lotesPerCampo],'siembras-historicas':['siembra',limits.siembras],
        animales: ['animal', limits.animales], maquinarias: ['maquinaria', limits.maquinarias], tambo: ['registroOrdene', limits.registrosOrdene], galpones: ['galponAvicola', limits.galponesAvicolas], 'registros-avicolas': ['registroAvicolaDiario', limits.registrosAvicolas], siembras: ['siembra', limits.siembras], cultivos: ['cultivoFrutihorticola', limits.cultivosFrutihorticolas], cuadros: ['cuadroYerba', limits.cuadrosYerba],
      } as const;
      const definition = definitions[dto.modulo as keyof typeof definitions];
      let actuales = 0;
      if (definition) {
        const repository = this.prisma[definition[0]] as unknown as { count(args: { where: object }): Promise<number> };
        actuales = await repository.count({ where: dto.modulo==='trabajos'?{organizacionId:org,activo:true,estado:{in:['PENDIENTE','EN_PROGRESO','PAUSADA']}}:dto.modulo==='lotes'?{campo:{organizacionId:org}}:dto.modulo === 'siembras'||dto.modulo==='siembras-historicas' ? { lote: { campo: { organizacionId: org } } } : { organizacionId: org } });
      }
      const limite = definition && !pro ? definition[1] : null;
      capacities.push({ actuales, limite, disponibles: limite === null ? null : Math.max(0, limite - actuales), solicitados: dto.modulo==='trabajos'?dto.activas!:dto.cantidad });
    }
    return { permitido: dto.cantidad <= technical && capacities.every(item => item.disponibles === null || item.solicitados <= item.disponibles), tecnico: technical, pro, cupos: capacities, aviso: 'Consulta anticipada. Los permisos, relaciones y cupos se vuelven a validar al confirmar.' };
  }
}
