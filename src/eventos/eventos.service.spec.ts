import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { EventosService } from './eventos.service';

describe('EventosService', () => {
  const prisma = {
    evento: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  let service: EventosService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => unknown) => callback(prisma),
    );
    service = new EventosService(prisma as unknown as PrismaService);
  });

  it('loads events from Prisma', async () => {
    prisma.evento.findMany.mockResolvedValue([]);

    await expect(service.findAll()).resolves.toEqual([]);
    expect(prisma.evento.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { id: 'asc' } }),
    );
  });

  it('persists new events', async () => {
    prisma.evento.create.mockResolvedValue({
      id: 2,
      nombre: 'Evento',
      fecha: '2026-12-20',
      ubicacion: 'Auditorio',
    });

    await service.create({
      nombre: 'Evento',
      fecha: '2026-12-20',
      ubicacion: 'Auditorio',
    });

    expect(prisma.evento.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          nombre: 'Evento',
          fecha: '2026-12-20',
          ubicacion: 'Auditorio',
        },
      }),
    );
  });

  it('replaces all editable event fields', async () => {
    prisma.evento.findUnique.mockResolvedValue({
      id: 1,
      nombre: 'Anterior',
      fecha: '2026-12-10',
      ubicacion: 'Anterior',
    });
    prisma.evento.update.mockResolvedValue({
      id: 1,
      nombre: 'Evento actualizado',
      fecha: '2026-12-20',
      ubicacion: 'Nueva ubicación',
    });

    const result = await service.replace(1, {
      nombre: 'Evento actualizado',
      fecha: '2026-12-20',
      ubicacion: 'Nueva ubicación',
    });

    expect(result.fecha).toBe('2026-12-20');
  });

  it('returns 404 for an unknown event', async () => {
    prisma.evento.findUnique.mockResolvedValue(null);

    await expect(service.findOne(404)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
