import { ImportQuotaService } from './import-quota.service';
describe('Consulta anticipada de cupos',()=>{
  const prisma={animal:{count:jest.fn()},actividadMiembro:{count:jest.fn()},cultivoFrutihorticola:{findFirst:jest.fn()},cosechaFrutihorticola:{count:jest.fn()}};
  const plan={isOrgPro:jest.fn(),checkProAccess:jest.fn(),getLimitesFree:()=>({animales:20,cosechasFrutihorticolasPorCultivo:10,actividadesActivas:3})};
  const access={requireModule:jest.fn(),requireCampoParaModulo:jest.fn()};
  const service=new ImportQuotaService(prisma as never,plan as never,access as never);
  beforeEach(()=>{jest.resetAllMocks();plan.isOrgPro.mockResolvedValue(false);access.requireModule.mockResolvedValue({esOwner:true});prisma.animal.count.mockResolvedValue(18);});
  it('anticipa el cupo restante sin escribir',async()=>{
    const result=await service.preview(7,3,{modulo:'animales',cantidad:3,grupos:[]});
    expect(result.permitido).toBe(false);expect(result.cupos[0].disponibles).toBe(2);
    expect(prisma.animal.count).toHaveBeenCalledWith({where:{organizacionId:3}});
  });
  it('acepta llegar al cupo exacto',async()=>{expect((await service.preview(7,3,{modulo:'animales',cantidad:2,grupos:[]})).permitido).toBe(true);});
  it('conserva Pro efectivo sin cambiar el plan',async()=>{plan.isOrgPro.mockResolvedValue(true);expect((await service.preview(7,3,{modulo:'animales',cantidad:500,grupos:[]})).permitido).toBe(true);});
  it('rechaza accesos revocados antes de consultar datos',async()=>{access.requireModule.mockRejectedValue(new Error('Revocado'));await expect(service.preview(7,3,{modulo:'animales',cantidad:1,grupos:[]})).rejects.toThrow('Revocado');expect(prisma.animal.count).not.toHaveBeenCalled();});
  it('rechaza grupos incompletos y destinos de otro establecimiento',async()=>{
    await expect(service.preview(7,3,{modulo:'cosechas-fruti',cantidad:2,grupos:[{destinoId:8,cantidad:1}]})).rejects.toThrow('destinos');
    prisma.cultivoFrutihorticola.findFirst.mockResolvedValue(null);
    await expect(service.preview(7,3,{modulo:'cosechas-fruti',cantidad:1,grupos:[{destinoId:8,cantidad:1}]})).rejects.toThrow('establecimiento');
  });
  it('aplica el cupo por cultivo, no como un total global',async()=>{
    prisma.cultivoFrutihorticola.findFirst.mockResolvedValue({id:8});prisma.cosechaFrutihorticola.count.mockResolvedValue(9);
    const result=await service.preview(7,3,{modulo:'cosechas-fruti',cantidad:2,grupos:[{destinoId:8,cantidad:2}]});
    expect(result.permitido).toBe(false);expect(result.cupos[0].disponibles).toBe(1);
  });
  it('no revela conteos de cosechas de un campo no asignado',async()=>{
    access.requireModule.mockResolvedValue({esOwner:false,usuarioOrganizacionId:20});
    prisma.cultivoFrutihorticola.findFirst.mockResolvedValue({id:8,campoId:11});
    access.requireCampoParaModulo.mockRejectedValue(new Error('Campo no asignado'));
    await expect(service.preview(7,3,{modulo:'cosechas-fruti',cantidad:1,grupos:[{destinoId:8,cantidad:1}]})).rejects.toThrow('Campo no asignado');
    expect(prisma.cosechaFrutihorticola.count).not.toHaveBeenCalled();
  });
  it('rechaza destinos repetidos aunque el total coincida',async()=>{
    await expect(service.preview(7,3,{modulo:'cosechas-fruti',cantidad:2,grupos:[{destinoId:8,cantidad:1},{destinoId:8,cantidad:1}]})).rejects.toThrow('destinos');
  });
  it('cuenta solo trabajos activos y no penaliza históricos completados',async()=>{
    prisma.actividadMiembro.count.mockResolvedValue(3);
    const historical=await service.preview(7,3,{modulo:'trabajos',cantidad:500,activas:0,grupos:[]});
    expect(historical.permitido).toBe(true);
    expect(historical.cupos[0].solicitados).toBe(0);
    expect(prisma.actividadMiembro.count).toHaveBeenCalledWith({where:{organizacionId:3,activo:true,estado:{in:['PENDIENTE','EN_PROGRESO','PAUSADA']}}});
    expect((await service.preview(7,3,{modulo:'trabajos',cantidad:1,activas:1,grupos:[]})).permitido).toBe(false);
  });
  it('no acepta un conteo incompleto de estados para trabajos',async()=>{
    await expect(service.preview(7,3,{modulo:'trabajos',cantidad:1,grupos:[]})).rejects.toThrow('estados');
    await expect(service.preview(7,3,{modulo:'trabajos',cantidad:1,activas:2,grupos:[]})).rejects.toThrow('estados');
  });
  it('conserva la restricción Pro para presupuestos y costos reales',async()=>{
    plan.checkProAccess.mockRejectedValue(new Error('Requiere Pro'));
    for(const modulo of ['costos-estimados','costos-reales'] as const)await expect(service.preview(7,3,{modulo,cantidad:1,grupos:[]})).rejects.toThrow('Pro');
  });
  it('los miembros no consultan datos operativos reservados al owner',async()=>{
    access.requireModule.mockResolvedValue({esOwner:false});
    await expect(service.preview(7,3,{modulo:'lluvias',cantidad:1,grupos:[]})).rejects.toThrow('owner');
  });
});
