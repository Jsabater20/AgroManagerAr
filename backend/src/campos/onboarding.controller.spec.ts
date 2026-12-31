import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { OnboardingController, OnboardingCampoDto } from './onboarding.controller';
import { CamposService } from './campos.service';
import { ImportRequestsService } from '../imports/import-requests.service';

describe('Bienvenida: campo y lote atómicos',()=>{
  let fields:Array<Record<string,any>>=[];
  let lots:Array<Record<string,any>>=[];
  let receipts:Map<string,any>;
  const tx={
    $executeRaw:jest.fn(),
    campo:{findMany:jest.fn(),create:jest.fn()},
    lote:{create:jest.fn()},
    importacionConfirmada:{findUnique:jest.fn(),create:jest.fn()},
  };
  const prisma={$transaction:jest.fn()};
  const access={requireModule:jest.fn()};
  const plan={checkCamposLimit:jest.fn(),checkLotesLimit:jest.fn()};
  const referidos={marcarPrimerCampoCreado:jest.fn()};
  const campos=new CamposService(prisma as never,plan as never,access as never,referidos as never,{} as never);
  const requests=new ImportRequestsService(prisma as never);
  const controller=new OnboardingController(campos,requests,access as never,plan as never);
  const req={user:{id:7},organizacionId:3};
  const dto={idempotencyKey:'31a8c393-a48a-4bb5-b3db-f931ad27b398',campo:{nombre:'Los Patitos',hectareas:150},lote:{nombre:'Norte',hectareas:50}};
  const receiptKey=(value:object)=>JSON.stringify(value);
  beforeEach(()=>{
    jest.resetAllMocks();fields=[];lots=[];receipts=new Map();
    access.requireModule.mockResolvedValue({esOwner:true});
    tx.campo.findMany.mockImplementation(async({where})=>fields.filter(item=>item.organizacionId===where.organizacionId));
    tx.campo.create.mockImplementation(async({data})=>{const row={id:fields.length+1,...data};fields.push(row);return row;});
    tx.lote.create.mockImplementation(async({data})=>{const row={id:lots.length+1,...data};lots.push(row);return row;});
    tx.importacionConfirmada.findUnique.mockImplementation(async({where})=>receipts.get(receiptKey(where.organizacionId_usuarioId_modulo_clave)));
    tx.importacionConfirmada.create.mockImplementation(async({data})=>{receipts.set(receiptKey({organizacionId:data.organizacionId,usuarioId:data.usuarioId,modulo:data.modulo,clave:data.clave}),data);return data;});
    prisma.$transaction.mockImplementation(async execute=>{
      const before={fields:structuredClone(fields),lots:structuredClone(lots),receipts:new Map(receipts)};
      try{return await execute(tx);}catch(error){fields=before.fields;lots=before.lots;receipts=before.receipts;throw error;}
    });
  });
  it('guarda juntos campo y lote sin exigir dividir toda la superficie',async()=>{
    const result=await controller.create(req,dto);
    expect(result).toEqual({id:1,nombre:'Los Patitos',conLote:true});
    expect(fields).toHaveLength(1);expect(lots).toHaveLength(1);
    expect(plan.checkCamposLimit).toHaveBeenCalledWith(3,expect.anything());
    expect(plan.checkLotesLimit).toHaveBeenCalledWith(3,1,expect.anything());
    expect(referidos.marcarPrimerCampoCreado).toHaveBeenCalledWith(7);
  });
  it('revierte el campo si falla el lote y no avanza el hito de referido',async()=>{
    tx.lote.create.mockRejectedValue(new Error('Fallo al guardar lote'));
    await expect(controller.create(req,dto)).rejects.toThrow('Fallo');
    expect(fields).toHaveLength(0);expect(lots).toHaveLength(0);expect(receipts.size).toBe(0);
    expect(referidos.marcarPrimerCampoCreado).not.toHaveBeenCalled();
  });
  it('revierte el campo si el cupo de lotes se agotó',async()=>{
    plan.checkLotesLimit.mockRejectedValue(new Error('Plan Free: cupo agotado'));
    await expect(controller.create(req,dto)).rejects.toThrow('cupo');
    expect(fields).toHaveLength(0);expect(lots).toHaveLength(0);
  });
  it('permite guardar sin lote ni catálogo de cultivos',async()=>{
    await controller.create(req,{...dto,lote:undefined});
    expect(fields).toHaveLength(1);expect(lots).toHaveLength(0);
    expect(plan.checkLotesLimit).not.toHaveBeenCalled();
  });
  it('un reintento conserva el resultado sin duplicar campos o lotes',async()=>{
    const first=await controller.create(req,dto);
    expect(await controller.create(req,dto)).toEqual(first);
    expect(fields).toHaveLength(1);expect(lots).toHaveLength(1);expect(receipts.size).toBe(1);
    await expect(controller.create(req,{...dto,campo:{...dto.campo,nombre:'Otro'}})).rejects.toThrow('otros datos');
  });
  it('un fallo posterior al commit no crea otro campo al recuperar la respuesta',async()=>{
    referidos.marcarPrimerCampoCreado.mockRejectedValueOnce(new Error('Hito no disponible'));
    await expect(controller.create(req,dto)).rejects.toThrow('Hito');
    await controller.create(req,dto);
    expect(fields).toHaveLength(1);expect(lots).toHaveLength(1);
  });
  it('rechaza nombres repetidos antes de crear y conserva los datos anteriores',async()=>{
    fields.push({id:9,nombre:' LOS   PATITOS ',organizacionId:3});
    await expect(controller.create(req,dto)).rejects.toThrow('Ya existe');
    expect(fields).toHaveLength(1);expect(lots).toHaveLength(0);
  });
  it('no confunde el mismo nombre en otra organización',async()=>{
    fields.push({id:9,nombre:'Los Patitos',organizacionId:99});
    await controller.create(req,dto);
    expect(fields).toHaveLength(2);
  });
  it('valida permisos nuevamente incluso después de una confirmación anterior',async()=>{
    await controller.create(req,dto);
    access.requireModule.mockResolvedValue({esOwner:false});
    await expect(controller.create(req,dto)).rejects.toThrow('owner');
    expect(fields).toHaveLength(1);
  });
  it('no admite nombres vacíos ni un lote mayor al campo',async()=>{
    await expect(controller.create(req,{...dto,campo:{...dto.campo,nombre:'  '}})).rejects.toThrow('nombre');
    await expect(controller.create(req,{...dto,lote:{nombre:'Grande',hectareas:151}})).rejects.toThrow('superficie');
    expect(tx.campo.create).not.toHaveBeenCalled();
  });
  it('los DTOs rechazan datos incompletos o superficies no válidas',async()=>{
    for(const payload of [{idempotencyKey:dto.idempotencyKey},{...dto,campo:{nombre:'Campo',hectareas:0}},{...dto,lote:{nombre:'Lote',hectareas:-1}}])expect((await validate(plainToInstance(OnboardingCampoDto,payload))).length).toBeGreaterThan(0);
    expect(await validate(plainToInstance(OnboardingCampoDto,dto))).toHaveLength(0);
  });
});
