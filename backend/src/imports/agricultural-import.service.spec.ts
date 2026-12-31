import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AgriculturalImportService } from './agricultural-import.service';
import { HistoricalSiembraDto, ImportCamposDto, ImportLotesDto } from './agricultural-import.dto';

describe('Importación agrícola de estructura e históricos',()=>{
  const tx={campo:{findMany:jest.fn()},lote:{findMany:jest.fn()},campania:{findMany:jest.fn(),create:jest.fn()},tipoCultivo:{count:jest.fn()},siembra:{findMany:jest.fn(),create:jest.fn(),update:jest.fn()}};
  const requests={run:jest.fn()};
  const campos={create:jest.fn(),addLote:jest.fn(),despuesDeCrearCampo:jest.fn()};
  const access={requireModule:jest.fn()};
  const plan={checkLotesLimit:jest.fn(),checkSiembrasBatchLimit:jest.fn()};
  const service=new AgriculturalImportService(requests as never,campos as never,access as never,plan as never);
  const key='31a8c393-a48a-4bb5-b3db-f931ad27b398';
  const row={loteId:7,tipoCultivoId:8,fechaSiembra:'2025-10-01',estado:'COSECHADA' as const};
  beforeEach(()=>{
    jest.resetAllMocks();access.requireModule.mockResolvedValue({esOwner:true});
    requests.run.mockImplementation(async(_org,_user,_mode,_key,_payload,execute)=>execute(tx));
    tx.campo.findMany.mockResolvedValue([]);tx.lote.findMany.mockResolvedValue([{id:7}]);tx.campania.findMany.mockResolvedValue([]);tx.siembra.findMany.mockResolvedValue([]);tx.tipoCultivo.count.mockResolvedValue(1);
  });
  it('crea campos mediante el servicio existente y conserva el hito de referido después del commit',async()=>{
    await service.fields(1,3,{idempotencyKey:key,campos:[{nombre:' El Ombú ',hectareas:150}]});
    expect(campos.create).toHaveBeenCalledWith({nombre:'El Ombú',hectareas:150},1,3,tx);
    expect(campos.despuesDeCrearCampo).toHaveBeenCalledWith(1);
    expect(requests.run.mock.calls[0].slice(0,4)).toEqual([3,1,'CAMPOS',key]);
  });
  it('no marca el primer campo cuando falla la transacción',async()=>{
    requests.run.mockRejectedValue(new Error('Fallo transaccional'));
    await expect(service.fields(1,3,{idempotencyKey:key,campos:[{nombre:'El Ombú',hectareas:150}]})).rejects.toThrow('Fallo');
    expect(campos.despuesDeCrearCampo).not.toHaveBeenCalled();
  });
  it('rechaza nombres repetidos normalizados antes de crear campos',async()=>{
    tx.campo.findMany.mockResolvedValue([{nombre:'El Ombú'}]);
    await expect(service.fields(1,3,{idempotencyKey:key,campos:[{nombre:'el ombu',hectareas:150}]})).rejects.toThrow('repetidos');
    expect(campos.create).not.toHaveBeenCalled();
  });
  it('rechaza nombres no textuales antes de crear datos',async()=>{
    await expect(service.fields(1,3,{idempotencyKey:key,campos:[{nombre:12 as unknown as string,hectareas:150}]})).rejects.toThrow('texto');
    expect(campos.create).not.toHaveBeenCalled();
  });
  it('rechaza miembros y claves ausentes antes de abrir la carga',async()=>{
    access.requireModule.mockResolvedValue({esOwner:false});
    await expect(service.historical(2,3,{idempotencyKey:key,siembras:[row]})).rejects.toThrow('owner');
    access.requireModule.mockResolvedValue({esOwner:true});
    await expect(service.historical(1,3,{siembras:[row]})).rejects.toThrow('clave');
    expect(requests.run).not.toHaveBeenCalled();
  });
  it('comprueba cupos y campos de destino antes de guardar lotes',async()=>{
    await expect(service.lots(1,3,{idempotencyKey:key,lotes:[{campoId:99,nombre:'Norte',hectareas:75}]})).rejects.toThrow('otro establecimiento');
    expect(plan.checkLotesLimit).toHaveBeenCalledWith(3,1,tx);expect(campos.addLote).not.toHaveBeenCalled();
  });
  it('rechaza campañas con período invertido sin guardar',async()=>{
    await expect(service.campaigns(1,3,{idempotencyKey:key,campanias:[{nombre:'2025/26',fechaInicio:'2026-01-01',fechaFin:'2025-01-01'}]})).rejects.toThrow('anterior');
    expect(tx.campania.create).not.toHaveBeenCalled();
  });
  it('acepta varias campañas cerradas del mismo lote sin tocar la siembra actual',async()=>{
    const result=await service.historical(1,3,{idempotencyKey:key,siembras:[row,{...row,fechaSiembra:'2024-10-01',estado:'PERDIDA'}]});
    expect(result.importados).toBe(2);expect(tx.siembra.create).toHaveBeenCalledTimes(2);expect(tx.siembra.update).not.toHaveBeenCalled();
    expect(plan.checkSiembrasBatchLimit).toHaveBeenCalledWith(3,2,tx);
  });
  it.each([
    [{...row,estado:'DESCONOCIDO'},'EN_CURSO'],
    [{...row,fechaSiembra:'2099-01-01'},'futura'],
    [{...row,campaniaId:999},'campaña'],
  ])('rechaza estados, fechas y campañas incompatibles: %p',async(candidate,message)=>{
    await expect(service.historical(1,3,{idempotencyKey:key,siembras:[candidate as typeof row]})).rejects.toThrow(message);
    expect(tx.siembra.create).not.toHaveBeenCalled();
  });
  it('bloquea duplicados existentes y de la propia planilla, sin sobrescribir',async()=>{
    tx.siembra.findMany.mockResolvedValue([row]);
    await expect(service.historical(1,3,{idempotencyKey:key,siembras:[row]})).rejects.toThrow('duplicará');
    tx.siembra.findMany.mockResolvedValue([]);
    await expect(service.historical(1,3,{idempotencyKey:key,siembras:[row,row]})).rejects.toThrow('duplicará');
    expect(tx.siembra.create).not.toHaveBeenCalled();
  });
  it('aplica los contratos de superficie y estado en los DTOs',async()=>{
    expect((await validate(plainToInstance(ImportCamposDto,{campos:[{nombre:'Campo',hectareas:0}]}))).length).toBeGreaterThan(0);
    expect((await validate(plainToInstance(ImportLotesDto,{lotes:[{campoId:-1,nombre:'Norte',hectareas:20}]}))).length).toBeGreaterThan(0);
    expect((await validate(plainToInstance(HistoricalSiembraDto,{...row,estado:'DESCONOCIDO'}))).length).toBeGreaterThan(0);
    expect(await validate(plainToInstance(HistoricalSiembraDto,{...row,estado:'EN_CURSO'}))).toEqual([]);
    expect(await validate(plainToInstance(HistoricalSiembraDto,row))).toEqual([]);
  });
  it('importa cosechadas antiguas y una siembra actual del mismo lote en una sola confirmación',async()=>{
    const result=await service.historical(1,3,{idempotencyKey:key,siembras:[{...row,fechaSiembra:'2018-10-01'},row,{...row,fechaSiembra:'2026-10-01',estado:'EN_CURSO'}]});
    expect(result.importados).toBe(3);expect(tx.siembra.create).toHaveBeenCalledTimes(3);expect(tx.siembra.update).not.toHaveBeenCalled();
  });
  it('no permite dos activas en el archivo ni reemplaza una activa ya registrada',async()=>{
    const current={...row,estado:'EN_CURSO' as const};
    await expect(service.historical(1,3,{idempotencyKey:key,siembras:[current,{...current,fechaSiembra:'2026-10-01'}]})).rejects.toThrow('en curso');
    tx.siembra.findMany.mockResolvedValue([{...current,fechaSiembra:'2024-01-01'}]);
    await expect(service.historical(1,3,{idempotencyKey:key,siembras:[current]})).rejects.toThrow('en curso');
    expect(tx.siembra.create).not.toHaveBeenCalled();
  });
  it('conserva la comprobación de fechas de campaña: no ignora períodos incompatibles',async()=>{
    tx.campania.findMany.mockResolvedValue([{id:12,fechaInicio:new Date('2026-01-01'),fechaFin:new Date('2026-12-31')}]);
    await expect(service.historical(1,3,{idempotencyKey:key,siembras:[{...row,campaniaId:12}]})).rejects.toThrow('campaña');
    expect(tx.siembra.create).not.toHaveBeenCalled();
  });
  it('admite campañas anteriores con sus fechas reales sin límite de antigüedad',async()=>{
    await service.campaigns(1,3,{idempotencyKey:key,campanias:[{nombre:'2010/11',fechaInicio:'2010-07-01',fechaFin:'2011-06-30'}]});
    expect(tx.campania.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({fechaInicio:new Date('2010-07-01')})}));
  });
});
