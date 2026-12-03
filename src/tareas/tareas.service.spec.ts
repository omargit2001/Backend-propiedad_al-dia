import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { TareasService } from './tareas.service';

describe('TareasService', () => {
  const prisma = {
    tarea: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  let service: TareasService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => unknown) => callback(prisma),
    );
    service = new TareasService(prisma as unknown as PrismaService);
  });

  it('loads tasks from Prisma', async () => {
    prisma.tarea.findMany.mockResolvedValue([]);

    await expect(service.findAll()).resolves.toEqual([]);
    expect(prisma.tarea.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { id: 'asc' } }),
    );
  });

  it('persists new tasks', async () => {
    prisma.tarea.create.mockResolvedValue({
      id: 2,
      titulo: 'Nueva',
      descripcion: 'Persistida',
      completada: false,
    });

    await service.create({ titulo: 'Nueva', descripcion: 'Persistida' });

    expect(prisma.tarea.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { titulo: 'Nueva', descripcion: 'Persistida' },
      }),
    );
  });

  it('replaces task fields and resets its managed completion state', async () => {
    prisma.tarea.findUnique.mockResolvedValue({
      id: 1,
      titulo: 'Anterior',
      descripcion: 'Anterior',
      completada: true,
    });
    prisma.tarea.update.mockResolvedValue({
      id: 1,
      titulo: 'Reemplazada',
      descripcion: 'Nueva',
      completada: false,
    });

    const result = await service.replace(1, {
      titulo: 'Reemplazada',
      descripcion: 'Nueva',
    });

    expect(result.completada).toBe(false);
    expect(prisma.tarea.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
        data: {
          titulo: 'Reemplazada',
          descripcion: 'Nueva',
          completada: false,
        },
      }),
    );
  });

  it('returns 404 for an unknown task', async () => {
    prisma.tarea.findUnique.mockResolvedValue(null);

    await expect(service.findOne(404)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
