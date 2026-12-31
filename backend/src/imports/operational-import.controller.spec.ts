import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { OperationalImportController } from './operational-import.controller';
import { ImportWorkDto, ImportRealCostsDto } from './operational-import.dto';

describe('Importaciones operativas y económicas 6C/6D',()=>{
  const tx={registroPrecipitacion:{findMany:jest.fn()},actividadMiembro:{findMany:jest.fn(),findFirst:jest.fn(),count:jest.fn(),create:jest.fn()},visibilidadModulo:{upsert:jest.fn()},observacionActividad:{create:jest.fn()},costoProductivo:{findMany:jest.fn(),findFirst:jest.fn(),create:jest.fn()},movimientoFinanciero:{findFirst:jest.fn(),findMany:jest.fn(),create:jest.fn(),update:jest.fn()}};
  const requests={run:jest.fn()};
  const access={requireModule:jest.fn()};
  const clima={crearPrecipitacion:jest.fn()};
  const activities={validarMiembroOrganizacion:jest.fn(),validarRecursoDeOrganizacion:jest.fn(),validarContexto:jest.fn(),validarFechas:jest.fn()};
  const costs={resolverContextoProductivo:jest.fn(),obtenerCategoriaFinanciera:jest.fn()};
  const plan={isOrgPro:jest.fn(),checkProAccess:jest.fn(),getLimitesFree:()=>({actividadesActivas:3})};
  const controller=new OperationalImportController(requests as never,access as never,clima as never,activities as never,costs as never,plan as never);
  const req={user:{id:7},organizacionId:3};
  const idempotencyKey='31a8c393-a48a-4bb5-b3db-f931ad27b398';
  const work={usuarioOrganizacionId:20,titulo:'Revisar alambrado',recursoTipo:'CAMPO',recursoId:1,fechaInicio:'2025-02-01',estado:'PENDIENTE',prioridad:'MEDIA'} as const;
  const cost={actividadId:21,rubro:'COMBUSTIBLE',descripcion:'Gasoil',monto:1000,fecha:'2025-02-01'} as const;
  const expense={id:22,moneda:'ARS',monto:1000,fecha:new Date('2025-02-01T18:00:00Z'),campoId:null,siembraId:null};
  beforeEach(()=>{
    jest.resetAllMocks();
    requests.run.mockImplementation(async(_org,_user,_mode,_key,_dto,execute)=>execute(tx));
    access.requireModule.mockResolvedValue({esOwner:true});
    plan.isOrgPro.mockResolvedValue(false);
    tx.registroPrecipitacion.findMany.mockResolvedValue([]);
    tx.actividadMiembro.findMany.mockResolvedValue([]);
    tx.actividadMiembro.count.mockResolvedValue(0);
    tx.actividadMiembro.create.mockResolvedValue({id:21});
    tx.actividadMiembro.findFirst.mockResolvedValue({id:21,titulo:'Revisar',recursoTipo:'CAMPO',recursoId:1,calculoOrigenId:null});
    tx.costoProductivo.findMany.mockResolvedValue([]);
    tx.costoProductivo.findFirst.mockResolvedValue(null);
    tx.movimientoFinanciero.findMany.mockResolvedValue([]);
    tx.movimientoFinanciero.findFirst.mockResolvedValue(expense);
    tx.movimientoFinanciero.create.mockResolvedValue({id:22});
    costs.resolverContextoProductivo.mockResolvedValue({campoId:1,loteId:null,siembraId:null,campaniaId:null,maquinariaId:null});
    costs.obtenerCategoriaFinanciera.mockReturnValue('COMBUSTIBLE');
  });
  it('comprueba permisos antes de recuperar o ejecutar una confirmación',async()=>{
    access.requireModule.mockResolvedValue({esOwner:false});
    await expect(controller.work(req,{idempotencyKey,registros:[work]})).rejects.toThrow('owner');
    expect(requests.run).not.toHaveBeenCalled();
  });
  it('exige clave de idempotencia y conserva el ámbito del establecimiento',async()=>{
    await expect(controller.work(req,{registros:[work]})).rejects.toThrow('clave');
    await controller.work(req,{idempotencyKey,registros:[work]});
    expect(requests.run).toHaveBeenCalledWith(3,7,'TRABAJOS',idempotencyKey,expect.anything(),expect.any(Function));
  });
  it('reutiliza las validaciones y el historial de lluvia dentro de la transacción',async()=>{
    const rain={campoId:1,fecha:'2025-02-01',milimetros:12};
    await controller.rain(req,{idempotencyKey,registros:[rain]});
    expect(clima.crearPrecipitacion).toHaveBeenCalledWith(7,3,rain,tx);
  });
  it('rechaza lluvias repetidas aunque el archivo indique hora local',async()=>{
    tx.registroPrecipitacion.findMany.mockResolvedValue([{campoId:1,loteId:null,fecha:new Date('2025-02-01')}]);
    await expect(controller.rain(req,{idempotencyKey,registros:[{campoId:1,fecha:'2025-02-01T23:00:00-03:00',milimetros:12}]})).rejects.toThrow('repetidos');
    expect(clima.crearPrecipitacion).not.toHaveBeenCalled();
  });
  it('rechaza lluvia futura sin escribir',async()=>{
    await expect(controller.rain(req,{idempotencyKey,registros:[{campoId:1,fecha:'2099-02-01',milimetros:12}]})).rejects.toThrow('futura');
    expect(clima.crearPrecipitacion).not.toHaveBeenCalled();
  });
  it('no consume cupo activo por trabajos históricos completados',async()=>{
    tx.actividadMiembro.count.mockResolvedValue(3);
    await controller.work(req,{idempotencyKey,registros:[{...work,estado:'COMPLETADA',fechaRealFin:'2025-02-02'}]});
    expect(tx.actividadMiembro.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({estado:'COMPLETADA',organizacionId:3,creadoPorId:7})}));
    expect(tx.visibilidadModulo.upsert).toHaveBeenCalledTimes(1);
  });
  it('rechaza trabajos activos cuando Free ya tiene tres',async()=>{
    tx.actividadMiembro.count.mockResolvedValue(3);
    await expect(controller.work(req,{idempotencyKey,registros:[work]})).rejects.toThrow('cupo');
    expect(tx.actividadMiembro.create).not.toHaveBeenCalled();
  });
  it('valida miembro y recurso existentes antes de crear',async()=>{
    activities.validarRecursoDeOrganizacion.mockRejectedValue(new Error('Recurso ajeno'));
    await expect(controller.work(req,{idempotencyKey,registros:[work]})).rejects.toThrow('ajeno');
    expect(activities.validarMiembroOrganizacion).toHaveBeenCalledWith(3,20);
    expect(tx.actividadMiembro.create).not.toHaveBeenCalled();
  });
  it('exige finalización real válida a trabajos completados',async()=>{
    await expect(controller.work(req,{idempotencyKey,registros:[{...work,estado:'COMPLETADA'}]})).rejects.toThrow('finalización');
    expect(tx.actividadMiembro.create).not.toHaveBeenCalled();
  });
  it('rechaza duplicados de trabajos normalizando título y fecha',async()=>{
    tx.actividadMiembro.findMany.mockResolvedValue([{...work,titulo:'  REVISAR  alambrado ',fechaInicio:new Date('2025-02-01T18:00:00Z')}]);
    await expect(controller.work(req,{idempotencyKey,registros:[work]})).rejects.toThrow('repetidos');
  });
  it('mantiene la restricción Pro de costos antes de ejecutar',async()=>{
    plan.checkProAccess.mockRejectedValue(new Error('Requiere Pro'));
    await expect(controller.real(req,{idempotencyKey,registros:[cost]})).rejects.toThrow('Pro');
    expect(requests.run).not.toHaveBeenCalled();
  });
  it('un presupuesto no genera egresos',async()=>{
    const {actividadId,...values}=cost;
    await controller.estimated(req,{idempotencyKey,registros:[{...values,recursoTipo:'CAMPO',recursoId:1}]});
    expect(tx.costoProductivo.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({tipo:'ESTIMADO',campoId:1})}));
    expect(tx.movimientoFinanciero.create).not.toHaveBeenCalled();
  });
  it('vincula un egreso elegido sin duplicarlo y asigna su destino explícito',async()=>{
    await controller.real(req,{idempotencyKey,registros:[{...cost,movimientoId:22}]});
    expect(tx.movimientoFinanciero.create).not.toHaveBeenCalled();
    expect(tx.movimientoFinanciero.update).toHaveBeenCalledWith({where:{id:22},data:{origen:'COSTO_PRODUCTIVO',campoId:1,siembraId:null}});
    expect(tx.costoProductivo.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({tipo:'REAL',actividadId:21,movimientoFinancieroId:22})}));
  });
  it('un egreso con otro destino no se reasigna silenciosamente',async()=>{
    tx.movimientoFinanciero.findFirst.mockResolvedValue({...expense,campoId:99});
    await expect(controller.real(req,{idempotencyKey,registros:[{...cost,movimientoId:22}]})).rejects.toThrow('destino');
    expect(tx.movimientoFinanciero.update).not.toHaveBeenCalled();
  });
  it('rechaza egresos ajenos o ya vinculados',async()=>{
    tx.movimientoFinanciero.findFirst.mockResolvedValue(null);
    await expect(controller.real(req,{idempotencyKey,registros:[{...cost,movimientoId:22}]})).rejects.toThrow('egreso');
    tx.movimientoFinanciero.findFirst.mockResolvedValue(expense);
    tx.costoProductivo.findFirst.mockResolvedValue({id:30});
    await expect(controller.real(req,{idempotencyKey,registros:[{...cost,movimientoId:22}]})).rejects.toThrow('vinculado');
  });
  it('advierte un gasto similar del mismo día antes de generar otro',async()=>{
    tx.movimientoFinanciero.findMany.mockResolvedValue([{...expense,concepto:'  GASOIL  '}]);
    await expect(controller.real(req,{idempotencyKey,registros:[cost]})).rejects.toThrow('similar');
    expect(tx.movimientoFinanciero.create).not.toHaveBeenCalled();
    expect(tx.movimientoFinanciero.findMany).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({organizacionId:3,fecha:{gte:new Date('2025-02-01'),lt:new Date('2025-02-02')}})}));
  });
  it('detecta costos reales repetidos aunque cambien espacios y hora',async()=>{
    tx.costoProductivo.findMany.mockResolvedValue([{descripcion:' GASOIL '}]);
    await expect(controller.real(req,{idempotencyKey,registros:[cost]})).rejects.toThrow('ya está');
    expect(tx.movimientoFinanciero.create).not.toHaveBeenCalled();
  });
  it('crea un solo egreso nuevo si no existe coincidencia',async()=>{
    await controller.real(req,{idempotencyKey,registros:[cost]});
    expect(tx.movimientoFinanciero.create).toHaveBeenCalledTimes(1);
    expect(tx.costoProductivo.create).toHaveBeenCalledTimes(1);
  });
  it('exige trabajos completados de la organización para costos reales',async()=>{
    tx.actividadMiembro.findFirst.mockResolvedValue(null);
    await expect(controller.real(req,{idempotencyKey,registros:[cost]})).rejects.toThrow('completado');
    expect(tx.movimientoFinanciero.create).not.toHaveBeenCalled();
  });
  it('valida estados y IDs de los lotes antes de ejecutar el controlador',async()=>{
    expect((await validate(plainToInstance(ImportWorkDto,{registros:[{...work,estado:'EN_PROGRESO'}]}))).length).toBeGreaterThan(0);
    expect((await validate(plainToInstance(ImportRealCostsDto,{registros:[{...cost,movimientoId:-1}]}))).length).toBeGreaterThan(0);
  });
});
