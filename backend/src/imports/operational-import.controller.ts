import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DemoGuard } from '../auth/demo.guard';
import { OrganizationGuard } from '../organizations/organization.guard';
import { MemberAccessService } from '../organizations/member-access.service';
import { ClimaService } from '../clima/clima.service';
import { ActividadesService } from '../actividades/actividades.service';
import { CostosProductivosService } from '../costos-productivos/costos-productivos.service';
import { PlanService } from '../plan/plan.service';
import { ImportRequestsService } from './import-requests.service';
import { ImportRainDto, ImportWorkDto, ImportEstimatedCostsDto, ImportRealCostsDto } from './operational-import.dto';
import { Auditar } from '../audit/decorators/audit.decorator';
type ImportRequest={user:{id:number};organizacionId:number};
const day=(date:string|Date)=>new Date(date).toISOString().slice(0,10);
const text=(value:string)=>value.trim().toLocaleLowerCase().replace(/\s+/g,' ');
const dateRange=(value:string)=>{const start=new Date(day(value));return {gte:start,lt:new Date(start.getTime()+86400000)};};
function unique(keys:string[],existing:string[]){const known=new Set(existing);for(const key of keys){if(known.has(key))throw new ConflictException('Hay registros repetidos o ya cargados. Revisá antes de confirmar.');known.add(key);}}
@Controller('importaciones/operaciones')
@UseGuards(JwtAuthGuard,DemoGuard,OrganizationGuard)
export class OperationalImportController {
  constructor(private readonly requests:ImportRequestsService,private readonly access:MemberAccessService,private readonly clima:ClimaService,private readonly activities:ActividadesService,private readonly costs:CostosProductivosService,private readonly plan:PlanService) {}
  private async owner(req:ImportRequest,module:string,key?:string){const access=await this.access.requireModule(req.user.id,req.organizacionId,module);if(!access.esOwner)throw new ForbiddenException('Solo el owner puede importar registros operativos y costos.');if(!key)throw new BadRequestException('Falta la clave de confirmación.');}
  @Post('lluvias') @Auditar('importar_lluvias','RegistroPrecipitacion')
  async rain(@Request() req:ImportRequest,@Body() dto:ImportRainDto){
    await this.owner(req,'Clima',dto.idempotencyKey);
    return this.requests.run(req.organizacionId,req.user.id,'LLUVIAS',dto.idempotencyKey!,dto,async tx=>{
      const existing=await tx.registroPrecipitacion.findMany({where:{organizacionId:req.organizacionId},select:{campoId:true,loteId:true,fecha:true}});
      const key=(row:{campoId:number;loteId?:number|null;fecha:string|Date})=>[row.campoId,row.loteId??'',typeof row.fecha==='string'?row.fecha.slice(0,10):day(row.fecha)].join('|');
      unique(dto.registros.map(key),existing.map(key));
      for(const row of dto.registros){if(day(row.fecha)>day(new Date()))throw new BadRequestException('No se puede importar lluvia medida de una fecha futura.');await this.clima.crearPrecipitacion(req.user.id,req.organizacionId,row,tx);}
      return {importados:dto.registros.length};
    });
  }
  @Post('trabajos') @Auditar('importar_trabajos','ActividadMiembro')
  async work(@Request() req:ImportRequest,@Body() dto:ImportWorkDto){
    await this.owner(req,'Tareas',dto.idempotencyKey);
    return this.requests.run(req.organizacionId,req.user.id,'TRABAJOS',dto.idempotencyKey!,dto,async tx=>{
      const existing=await tx.actividadMiembro.findMany({where:{organizacionId:req.organizacionId},select:{usuarioOrganizacionId:true,recursoTipo:true,recursoId:true,titulo:true,fechaInicio:true}});
      const key=(row:{usuarioOrganizacionId:number;recursoTipo:string;recursoId?:number|null;titulo:string;fechaInicio:string|Date})=>[row.usuarioOrganizacionId,row.recursoTipo,row.recursoId??'',text(row.titulo),day(row.fechaInicio)].join('|');
      unique(dto.registros.map(key),existing.map(key));
      if(!await this.plan.isOrgPro(req.organizacionId,tx)){const active=await tx.actividadMiembro.count({where:{organizacionId:req.organizacionId,activo:true,estado:{in:['PENDIENTE','EN_PROGRESO','PAUSADA']}}});if(active+dto.registros.filter(row=>row.estado==='PENDIENTE').length>this.plan.getLimitesFree().actividadesActivas)throw new ForbiddenException('La carga supera el cupo de trabajos activos del plan Free.');}
      for(const row of dto.registros){if(row.titulo.trim().length<3)throw new BadRequestException('El título requiere al menos tres caracteres.');await this.activities.validarMiembroOrganizacion(req.organizacionId,row.usuarioOrganizacionId);await this.activities.validarRecursoDeOrganizacion(req.organizacionId,row.recursoTipo,row.recursoId??null);this.activities.validarContexto(row.recursoTipo,row.contexto);this.activities.validarFechas(new Date(row.fechaInicio),row.fechaEstimadaFin?new Date(row.fechaEstimadaFin):null);if(row.estado==='COMPLETADA'){if(!row.fechaRealFin||new Date(row.fechaRealFin)<new Date(row.fechaInicio)||new Date(row.fechaRealFin)>new Date())throw new BadRequestException('Un trabajo completado necesita fecha real de finalización válida, no futura.');}else if(row.fechaRealFin)throw new BadRequestException('Un trabajo pendiente no puede tener finalización real.');}
      for(const row of dto.registros){const {observacionInicial,calculoOrigenId,...data}=row;if(calculoOrigenId)throw new BadRequestException('Los cálculos se vinculan desde su flujo específico.');const work=await tx.actividadMiembro.create({data:{...data,organizacionId:req.organizacionId,creadoPorId:req.user.id,fechaInicio:new Date(row.fechaInicio),fechaEstimadaFin:row.fechaEstimadaFin?new Date(row.fechaEstimadaFin):null,fechaRealFin:row.fechaRealFin?new Date(row.fechaRealFin):null}});await tx.visibilidadModulo.upsert({where:{usuarioOrganizacionId_moduloNombre:{usuarioOrganizacionId:row.usuarioOrganizacionId,moduloNombre:'Tareas'}},create:{usuarioOrganizacionId:row.usuarioOrganizacionId,moduloNombre:'Tareas',activo:true},update:{activo:true}});if(observacionInicial?.trim())await tx.observacionActividad.create({data:{actividadMiembroId:work.id,autorId:req.user.id,contenido:observacionInicial.trim(),estadoActividadAlMomento:row.estado}});}
      return {importados:dto.registros.length};
    });
  }
  @Post('costos-estimados') @Auditar('importar_costos_estimados','CostoProductivo')
  async estimated(@Request() req:ImportRequest,@Body() dto:ImportEstimatedCostsDto){
    await this.owner(req,'Finanzas',dto.idempotencyKey);await this.plan.checkProAccess(req.organizacionId,'La proyección de costos');
    return this.requests.run(req.organizacionId,req.user.id,'COSTOS_ESTIMADOS',dto.idempotencyKey!,dto,async tx=>{
      const existing=await tx.costoProductivo.findMany({where:{organizacionId:req.organizacionId,tipo:'ESTIMADO'}});
      const seen=new Set<string>();
      for(const row of dto.registros){if(!row.descripcion.trim())throw new BadRequestException('La descripción del costo es obligatoria.');const context=await this.costs.resolverContextoProductivo(req.organizacionId,row);if(!context.campoId&&!context.loteId&&!context.siembraId&&!context.campaniaId)throw new BadRequestException('Elegí un recurso productivo válido.');const key=[JSON.stringify(context),row.rubro,text(row.descripcion),Number(row.monto),day(row.fecha)].join('|');if(seen.has(key)||existing.some(item=>item.rubro===row.rubro&&item.campoId===context.campoId&&item.loteId===context.loteId&&item.siembraId===context.siembraId&&item.campaniaId===context.campaniaId&&item.maquinariaId===context.maquinariaId&&text(item.descripcion)===text(row.descripcion)&&Number(item.monto)===row.monto&&day(item.fecha)===day(row.fecha)))throw new ConflictException('Ese costo estimado ya existe o está repetido.');seen.add(key);const {recursoTipo,recursoId,...data}=row;await tx.costoProductivo.create({data:{...data,...context,organizacionId:req.organizacionId,creadoPorId:req.user.id,tipo:'ESTIMADO',fecha:new Date(row.fecha),idempotencyKey:`${req.organizacionId}:${dto.idempotencyKey}:estimado:${seen.size}`}});}
      return {importados:dto.registros.length};
    });
  }
  @Post('costos-reales') @Auditar('importar_costos_reales','CostoProductivo')
  async real(@Request() req:ImportRequest,@Body() dto:ImportRealCostsDto){
    await this.owner(req,'Finanzas',dto.idempotencyKey);await this.plan.checkProAccess(req.organizacionId,'El registro de costos reales');
    return this.requests.run(req.organizacionId,req.user.id,'COSTOS_REALES',dto.idempotencyKey!,dto,async tx=>{
      for(const [index,row] of dto.registros.entries()){
        if(!row.descripcion.trim())throw new BadRequestException('La descripción del costo es obligatoria.');
        const activity=await tx.actividadMiembro.findFirst({where:{id:row.actividadId,organizacionId:req.organizacionId,estado:'COMPLETADA'}});if(!activity)throw new BadRequestException('El costo real requiere un trabajo completado de este establecimiento.');
        const context=await this.costs.resolverContextoProductivo(req.organizacionId,activity);
        const candidates=await tx.costoProductivo.findMany({where:{organizacionId:req.organizacionId,actividadId:activity.id,tipo:'REAL',rubro:row.rubro,monto:row.monto,fecha:dateRange(row.fecha)}});if(candidates.some(item=>text(item.descripcion)===text(row.descripcion)))throw new ConflictException('Ese costo real ya está registrado.');
        let movement;
        if(row.movimientoId){movement=await tx.movimientoFinanciero.findFirst({where:{id:row.movimientoId,organizacionId:req.organizacionId,tipo:'EGRESO'}});if(!movement||movement.moneda!=='ARS'||Number(movement.monto)!==row.monto||day(movement.fecha)!==day(row.fecha)||(movement.campoId!=null&&movement.campoId!==context.campoId)||(movement.siembraId!=null&&movement.siembraId!==context.siembraId))throw new BadRequestException('El egreso elegido no coincide con monto, moneda, fecha o destino del costo.');if(await tx.costoProductivo.findFirst({where:{movimientoFinancieroId:movement.id}}))throw new ConflictException('El egreso ya está vinculado a otro costo.');await tx.movimientoFinanciero.update({where:{id:movement.id},data:{origen:'COSTO_PRODUCTIVO',campoId:context.campoId,siembraId:context.siembraId}});}
        else {const expenses=await tx.movimientoFinanciero.findMany({where:{organizacionId:req.organizacionId,tipo:'EGRESO',moneda:'ARS',monto:row.monto,fecha:dateRange(row.fecha),AND:[{OR:[{campoId:context.campoId},{campoId:null}]},{OR:[{siembraId:context.siembraId},{siembraId:null}]}]}});if(expenses.some(item=>text(item.concepto)===text(row.descripcion)))throw new ConflictException('Hay un egreso similar: elegilo explícitamente en Movimiento existente para evitar duplicarlo.');movement=await tx.movimientoFinanciero.create({data:{usuarioId:req.user.id,organizacionId:req.organizacionId,tipo:'EGRESO',origen:'COSTO_PRODUCTIVO',concepto:row.descripcion.trim(),monto:row.monto,moneda:'ARS',fecha:new Date(row.fecha),categoria:this.costs.obtenerCategoriaFinanciera(row.rubro),campoId:context.campoId,siembraId:context.siembraId,observaciones:`Costo real del trabajo: ${activity.titulo}`}});}
        const {movimientoId,...data}=row;
        await tx.costoProductivo.create({data:{...data,...context,actividadId:activity.id,calculoGuardadoId:activity.calculoOrigenId,movimientoFinancieroId:movement.id,organizacionId:req.organizacionId,creadoPorId:req.user.id,tipo:'REAL',fecha:new Date(row.fecha),idempotencyKey:`${req.organizacionId}:${dto.idempotencyKey}:real:${index}`}});
      }
      return {importados:dto.registros.length};
    });
  }
}
