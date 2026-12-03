import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PasswordService } from '../auth/password.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsuariosService } from './usuarios.service';

describe('UsuariosService', () => {
  const prisma = {
    usuario: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const passwords = { hashPassword: jest.fn() };
  let service: UsuariosService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => unknown) => callback(prisma),
    );
    service = new UsuariosService(
      prisma as unknown as PrismaService,
      passwords as unknown as PasswordService,
    );
    passwords.hashPassword.mockResolvedValue('argon2id-hash');
  });

  it('creates a persisted user with a normalized email and password hash', async () => {
    prisma.usuario.create.mockResolvedValue({
      id: 8,
      ci: '12345678',
      nombreCompleto: 'Ana Ejemplo',
      email: 'ana@example.com',
      telefono: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const result = await service.create({
      ci: '12345678',
      nombreCompleto: ' Ana Ejemplo ',
      correo: ' Ana@Example.com ',
      password: 'ClaveSegura123!',
    });

    expect(prisma.usuario.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ci: '12345678',
          nombreCompleto: 'Ana Ejemplo',
          email: 'ana@example.com',
          passwordHash: 'argon2id-hash',
          roles: { connect: { codigo: 'CIUDADANO' } },
        }),
      }),
    );
    expect(result).not.toHaveProperty('passwordHash');
    expect(result.correo).toBe('ana@example.com');
  });

  it('maps duplicate database identifiers to HTTP 409', async () => {
    prisma.usuario.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '7.10.1',
      }),
    );

    await expect(
      service.create({
        ci: '12345678',
        nombreCompleto: 'Ana Ejemplo',
        correo: 'ana@example.com',
        password: 'ClaveSegura123!',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('reads only persisted active users', async () => {
    prisma.usuario.findFirst.mockResolvedValue(null);

    await expect(service.findOne(404)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.usuario.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 404, deletedAt: null },
      }),
    );
  });

  it('hashes password changes before persisting them', async () => {
    prisma.usuario.findFirst.mockResolvedValue({
      id: 8,
      ci: '12345678',
      nombreCompleto: 'Ana Ejemplo',
      email: 'ana@example.com',
      telefono: null,
      createdAt: new Date(),
    });
    prisma.usuario.update.mockResolvedValue({
      id: 8,
      ci: '12345678',
      nombreCompleto: 'Ana Ejemplo',
      email: 'ana@example.com',
      telefono: null,
      createdAt: new Date(),
    });

    await service.update(8, { password: 'NuevaClave123!' });

    expect(prisma.usuario.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { passwordHash: 'argon2id-hash' },
      }),
    );
  });
});
