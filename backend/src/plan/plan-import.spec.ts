import { PlanService } from './plan.service';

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
