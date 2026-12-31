import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { CamposService } from '../campos/campos.service';
import { MemberAccessService } from '../organizations/member-access.service';
import { PlanService } from '../plan/plan.service';
import { ImportRequestsService } from './import-requests.service';
import { ImportCamposDto, ImportCampaniasDto, ImportHistoricalSiembrasDto, ImportLotesDto } from './agricultural-import.dto';

const normalized=(name:string)=>name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
function uniqueNames(names:string[],existing:string[]) {
  const known=new Set(existing.map(normalized));
  for(const name of names){if(typeof name!=='string')throw new BadRequestException('Los nombres deben ser texto.');const key=normalized(name);if(!key)throw new BadRequestException('Completá los nombres antes de importar.');if(known.has(key))throw new ConflictException('Hay nombres repetidos o ya registrados. Elegí el destino existente en lugar de crearlo otra vez.');known.add(key);}
}
@Injectable()
export class AgriculturalImportService {
  constructor(private readonly requests:ImportRequestsService,private readonly campos:CamposService,private readonly access:MemberAccessService,private readonly plan:PlanService) {}
  private async owner(user:number,org:number,module:string,key?:string) {
    const access=await this.access.requireModule(user,org,module);
    if(!access.esOwner)throw new ForbiddenException('Solo el owner puede importar la estructura e históricos del establecimiento.');
    if(!key)throw new BadRequestException('Revisá y confirmá la importación con una clave válida.');
  }
  async fields(user:number,org:number,dto:ImportCamposDto) {
    await this.owner(user,org,'Campos',dto.idempotencyKey);
    const result=await this.requests.run(org,user,'CAMPOS',dto.idempotencyKey!,dto,async tx=>{
      const existing=await tx.campo.findMany({where:{organizacionId:org},select:{nombre:true}});
      uniqueNames(dto.campos.map(row=>row.nombre),existing.map(row=>row.nombre));
      for(const row of dto.campos)await this.campos.create({...row,nombre:row.nombre.trim()},user,org,tx);
      return {importados:dto.campos.length};
    });
    await this.campos.despuesDeCrearCampo(user);
    return result;
  }
  async lots(user:number,org:number,dto:ImportLotesDto) {
    await this.owner(user,org,'Campos',dto.idempotencyKey);
    return this.requests.run(org,user,'LOTES',dto.idempotencyKey!,dto,async tx=>{
      await this.plan.checkLotesLimit(org,dto.lotes.length,tx);
      const ids=[...new Set(dto.lotes.map(row=>row.campoId))];
      const fields=await tx.campo.findMany({where:{id:{in:ids},organizacionId:org},select:{id:true}});
      if(fields.length!==ids.length)throw new ForbiddenException('Hay campos inexistentes o de otro establecimiento.');
      for(const id of ids){const existing=await tx.lote.findMany({where:{campoId:id},select:{nombre:true}});uniqueNames(dto.lotes.filter(row=>row.campoId===id).map(row=>row.nombre),existing.map(row=>row.nombre));}
      for(const row of dto.lotes)await this.campos.addLote(row.campoId,{nombre:row.nombre.trim(),hectareas:row.hectareas},user,org,tx);
      return {importados:dto.lotes.length};
    });
  }
  async campaigns(user:number,org:number,dto:ImportCampaniasDto) {
    await this.owner(user,org,'Siembras',dto.idempotencyKey);
    return this.requests.run(org,user,'CAMPANIAS',dto.idempotencyKey!,dto,async tx=>{
      const existing=await tx.campania.findMany({where:{organizacionId:org},select:{nombre:true}});
      uniqueNames(dto.campanias.map(row=>row.nombre),existing.map(row=>row.nombre));
      for(const row of dto.campanias){if(row.fechaFin&&new Date(row.fechaFin)<new Date(row.fechaInicio))throw new BadRequestException('La fecha final de campaña no puede ser anterior al inicio.');}
      for(const row of dto.campanias)await tx.campania.create({data:{...row,nombre:row.nombre.trim(),usuarioId:user,organizacionId:org,fechaInicio:new Date(row.fechaInicio),fechaFin:row.fechaFin?new Date(row.fechaFin):undefined}});
      return {importados:dto.campanias.length};
    });
  }
  async historical(user:number,org:number,dto:ImportHistoricalSiembrasDto) {
    await this.owner(user,org,'Siembras',dto.idempotencyKey);
    return this.requests.run(org,user,'SIEMBRAS_HISTORICAS',dto.idempotencyKey!,dto,async tx=>{
      await this.plan.checkSiembrasBatchLimit(org,dto.siembras.length,tx);
      const ids=[...new Set(dto.siembras.map(row=>row.loteId))];
      const lots=await tx.lote.findMany({where:{id:{in:ids},campo:{organizacionId:org}},select:{id:true}});
      if(lots.length!==ids.length)throw new ForbiddenException('Hay lotes inexistentes o de otro establecimiento.');
      const cropIds=[...new Set(dto.siembras.map(row=>row.tipoCultivoId))];
      if((await tx.tipoCultivo.count({where:{id:{in:cropIds}}}))!==cropIds.length)throw new BadRequestException('Hay tipos de cultivo que no existen.');
      const campaigns=await tx.campania.findMany({where:{organizacionId:org},select:{id:true,fechaInicio:true,fechaFin:true}});
      const key=(row:{loteId:number;tipoCultivoId:number;fechaSiembra:string|Date})=>[row.loteId,row.tipoCultivoId,new Date(row.fechaSiembra).toISOString().slice(0,10)].join('|');
      const existing=await tx.siembra.findMany({where:{loteId:{in:ids}},select:{loteId:true,tipoCultivoId:true,fechaSiembra:true,estado:true}});
      const known=new Set(existing.map(key));
      const activeLots=new Set(existing.filter(item=>item.estado==='EN_CURSO').map(item=>item.loteId));
      for(const row of dto.siembras){
        if(!['EN_CURSO','COSECHADA','PERDIDA'].includes(row.estado))throw new BadRequestException('Indicá EN_CURSO, COSECHADA o PERDIDA para cada siembra.');
        if(new Date(row.fechaSiembra)>new Date())throw new BadRequestException('Una siembra histórica no puede tener fecha futura.');
        if(known.has(key(row)))throw new ConflictException('Ya hay una siembra con ese lote, cultivo y fecha. No se actualizará ni duplicará.');
        known.add(key(row));
        if(row.estado==='EN_CURSO'){
          if(activeLots.has(row.loteId))throw new ConflictException('Hay más de una siembra en curso para el mismo lote. Revisá su estado antes de importar.');
          activeLots.add(row.loteId);
        }
        if(row.campaniaId){const campaign=campaigns.find(item=>item.id===row.campaniaId);const date=new Date(row.fechaSiembra);if(!campaign||date<campaign.fechaInicio||(campaign.fechaFin&&date>campaign.fechaFin))throw new BadRequestException('Revisá la campaña y las fechas de la siembra histórica.');}
      }
      for(const row of dto.siembras)await tx.siembra.create({data:{...row,usuarioId:user,fechaSiembra:new Date(row.fechaSiembra),observaciones:row.observaciones?.trim()||null}});
      return {importados:dto.siembras.length};
    });
  }
}
