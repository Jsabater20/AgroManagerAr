import { PlanService } from './plan.service';

describe('Plan efectivo al importar', () => {
  const prisma = { organizacion: { findUnique: jest.fn() } };
  const service = new PlanService(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it.each([
    [{ plan: 'PRO', beneficiosPro: [] }, true],
    [{ plan: 'FREE', beneficiosPro: [{ id: 1 }] }, true],
    [{ plan: 'FREE', beneficiosPro: [] }, false],
    [null, false],
  ])('mantiene la suscripción paga y los beneficios vigentes separados: %p', async (organization, expected) => {
    prisma.organizacion.findUnique.mockResolvedValue(organization);
    await expect(service.isOrgPro(3)).resolves.toBe(expected);
    expect(prisma.organizacion.findUnique).toHaveBeenCalledWith({
      where: { id: 3 },
      select: { plan: true, beneficiosPro: { where: { activo: true, fechaInicio: { lte: expect.any(Date) }, fechaFin: { gt: expect.any(Date) } }, select: { id: true }, take: 1 } },
    });
  });
});

describe.each([
  ['animal', 'checkAnimalesBatchLimit', 20],
  ['siembra', 'checkSiembrasBatchLimit', 10],
  ['maquinaria', 'checkMaquinariasBatchLimit', 5],
  ['galponAvicola', 'checkGalponesAvicolasBatchLimit', 1],
  ['registroAvicolaDiario', 'checkRegistrosAvicolasBatchLimit', 30],
  ['registroOrdene', 'checkRegistrosOrdeneBatchLimit', 30],
] as const)('Cupos de importación %s', (model, method, limit) => {
  const count = jest.fn();
  const prisma = { [model]: { count } };
  const service = new PlanService(prisma as never);
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(service, 'isOrgPro').mockResolvedValue(false);
  });
  afterEach(() => jest.restoreAllMocks());
  it('permite llegar exactamente al cupo Free', async () => {
    count.mockResolvedValue(limit - 1);
    await expect(service[method](3, 1)).resolves.toBeUndefined();
    const where = model === 'siembra' ? { lote: { campo: { organizacionId: 3 } } } : { organizacionId: 3 };
    expect(count).toHaveBeenCalledWith({ where });
  });
  it('rechaza superar el cupo Free', async () => {
    count.mockResolvedValue(limit);
    await expect(service[method](3, 1)).rejects.toThrow('Plan Free');
  });
  it('respeta el plan efectivo Pro sin aplicar cupos Free', async () => {
    jest.spyOn(service, 'isOrgPro').mockResolvedValue(true);
    await expect(service[method](3, 500)).resolves.toBeUndefined();
    expect(count).not.toHaveBeenCalled();
  });
});
