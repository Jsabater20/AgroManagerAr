import { FinanzasService } from './finanzas.service';
import { TamboService } from '../tambo/tambo.service';
import { AvicolaService } from '../avicola/avicola.service';

describe('Reimportación de registros existentes', () => {
  const prisma = {
    movimientoFinanciero: { findMany: jest.fn(),create:jest.fn() },
    registroOrdene: { findMany: jest.fn() },
    galponAvicola: { findMany: jest.fn() },
    registroAvicolaDiario: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const access = { requireModule: jest.fn() };
  const plan = { checkRegistrosOrdeneBatchLimit: jest.fn(), checkRegistrosAvicolasBatchLimit: jest.fn() };
  beforeEach(() => {
    jest.clearAllMocks();
    access.requireModule.mockResolvedValue({ esOwner: true });
  });
  it('Finanzas rechaza un movimiento existente sin escribir', async () => {
    const row = { tipo: 'EGRESO', concepto: 'Gasoil', monto: 12000, fecha: '2026-12-01', categoria: 'COMBUSTIBLE' };
    prisma.movimientoFinanciero.findMany.mockResolvedValue([{ ...row, fecha: new Date(row.fecha), campoId: null, siembraId: null }]);
    const service = new FinanzasService(prisma as never, access as never);
    await expect(service.importar(7, 3, { movimientos: [row] } as never)).rejects.toThrow('ya está registrado');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('Finanzas importa ingresos y egresos antiguos juntos sin limitar el año',async()=>{
    prisma.movimientoFinanciero.findMany.mockResolvedValue([]);
    prisma.movimientoFinanciero.create.mockImplementation(async({data})=>({id:1,...data}));
    prisma.$transaction.mockImplementation(async execute=>execute(prisma));
    const service=new FinanzasService(prisma as never,access as never);
    const result=await service.importar(7,3,{movimientos:[{tipo:'EGRESO',concepto:'Semillas antiguas',monto:1200,fecha:'2010-05-14',categoria:'INSUMO'},{tipo:'INGRESO',concepto:'Venta campaña anterior',monto:5000,fecha:'2018-06-01',categoria:'COSECHA'}]} as never);
    expect(result.importados).toBe(2);
    expect(prisma.movimientoFinanciero.create).toHaveBeenCalledWith({data:expect.objectContaining({fecha:new Date('2010-05-14'),organizacionId:3,tipo:'EGRESO'})});
    expect(prisma.movimientoFinanciero.create).toHaveBeenCalledWith({data:expect.objectContaining({fecha:new Date('2018-06-01'),tipo:'INGRESO'})});
  });
  it('Tambo rechaza el mismo animal/fecha/turno', async () => {
    prisma.registroOrdene.findMany.mockResolvedValue([{ animalId: null, fecha: new Date('2026-12-01'), turno: 'MANANA' }]);
    const service = new TamboService(prisma as never, access as never, plan as never);
    await expect(service.importar({ registros: [{ fecha: '2026-12-01', turno: 'MANANA', litros: 500 }] } as never, 7, 3)).rejects.toThrow('ya está registrado');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('Avícola detecta duplicado diario aunque la hora guardada sea diferente', async () => {
    prisma.galponAvicola.findMany.mockResolvedValue([{ id: 1 }]);
    prisma.registroAvicolaDiario.findMany.mockResolvedValue([{ galponId: 1, fecha: new Date('2026-12-01T15:00:00Z') }]);
    const service = new AvicolaService(prisma as never, access as never, plan as never);
    await expect(service.importarRegistros({ registros: [{ galponId: 1, fecha: '2026-12-01', avesPresentes: 100 }] }, 7, 3)).rejects.toThrow('Ya existe');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
