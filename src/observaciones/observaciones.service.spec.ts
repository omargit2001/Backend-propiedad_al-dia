import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ObservacionesService } from './observaciones.service';

describe('ObservacionesService', () => {
  const prisma = {
    tramite: { findUnique: jest.fn() },
    observacion: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  let service: ObservacionesService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => unknown) => callback(prisma),
    );
    prisma.tramite.findUnique.mockResolvedValue({ id: 1 });
    service = new ObservacionesService(prisma as unknown as PrismaService);
  });

  it('filters persisted observations by procedure', async () => {
    prisma.observacion.findMany.mockResolvedValue([]);

    await service.findAll(1);

    expect(prisma.observacion.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tramiteId: 1 } }),
    );
  });

  it('stores the admin author and includes it in the response', async () => {
    prisma.observacion.create.mockResolvedValue({
      id: 5,
      tramiteId: 1,
      autorId: 7,
      descripcion: 'Falta documento',
      resuelta: false,
      fechaCreacion: new Date(),
      updatedAt: new Date(),
      autor: { id: 7, email: 'admin@example.com' },
    });

    await service.create({ tramiteId: 1, descripcion: 'Falta documento' }, 7);

    expect(prisma.observacion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          tramiteId: 1,
          descripcion: 'Falta documento',
          resuelta: false,
          autorId: 7,
        },
        include: { autor: { select: { id: true, email: true } } },
      }),
    );
  });

  it('rejects observations whose procedure does not exist', async () => {
    prisma.tramite.findUnique.mockResolvedValue(null);

    await expect(
      service.create({ tramiteId: 404, descripcion: 'Observación' }, 7),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.observacion.create).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown observation', async () => {
    prisma.observacion.findUnique.mockResolvedValue(null);

    await expect(service.findOne(404)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
