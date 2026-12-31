import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MemberAccessService } from './member-access.service';

describe('Accesos vigentes antes de importar', () => {
  const prisma = {
    organizacion: { findUnique: jest.fn() },
    usuarioOrganizacion: { findUnique: jest.fn() },
    asignacionCampo: { findFirst: jest.fn() },
  };
  const service = new MemberAccessService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.organizacion.findUnique.mockResolvedValue({ propietarioId: 1 });
    prisma.usuarioOrganizacion.findUnique.mockResolvedValue({ id: 20, activo: true, VisibilidadModulo: [{ activo: true }] });
    prisma.asignacionCampo.findFirst.mockResolvedValue({ id: 30 });
  });

  it('resuelve el owner desde la organización, no desde un rol enviado por el cliente', async () => {
    await expect(service.requireModule(1, 3, 'Maquinarias')).resolves.toEqual({ esOwner: true });
    expect(prisma.usuarioOrganizacion.findUnique).not.toHaveBeenCalled();
  });

  it('busca la membresía en la organización solicitada', async () => {
    await expect(service.requireModule(7, 3, 'Maquinarias')).resolves.toEqual({ esOwner: false, usuarioOrganizacionId: 20 });
    expect(prisma.usuarioOrganizacion.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { usuarioId_organizacionId: { usuarioId: 7, organizacionId: 3 } },
      select: expect.objectContaining({ VisibilidadModulo: { where: { moduloNombre: 'Maquinarias' }, select: { activo: true } } }),
    }));
  });

  it.each([null, { activo: false, VisibilidadModulo: [{ activo: true }] }, { activo: true, VisibilidadModulo: [] }, { activo: true, VisibilidadModulo: [{ activo: false }] }])('rechaza membresía ausente, inactiva o módulo revocado: %p', async member => {
    prisma.usuarioOrganizacion.findUnique.mockResolvedValue(member);
    await expect(service.requireModule(7, 3, 'Maquinarias')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('no acepta organizaciones inexistentes', async () => {
    prisma.organizacion.findUnique.mockResolvedValue(null);
    await expect(service.requireModule(7, 3, 'Maquinarias')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('verifica una asignación activa al campo para el miembro actual', async () => {
    await service.requireCampoParaModulo(7, 3, 8, 'Finanzas');
    expect(prisma.asignacionCampo.findFirst).toHaveBeenCalledWith({
      where: { usuarioOrganizacionId: 20, campoId: 8, activo: true }, select: { id: true },
    });
    prisma.asignacionCampo.findFirst.mockResolvedValue(null);
    await expect(service.requireCampoParaModulo(7, 3, 8, 'Finanzas')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
