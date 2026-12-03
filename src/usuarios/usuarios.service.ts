import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PasswordService } from '../auth/password.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';

const usuarioSelect = {
  id: true,
  ci: true,
  nombreCompleto: true,
  email: true,
  telefono: true,
  createdAt: true,
} satisfies Prisma.UsuarioSelect;

type UsuarioRecord = Prisma.UsuarioGetPayload<{
  select: typeof usuarioSelect;
}>;

export interface Usuario {
  id: number;
  ci: string | null;
  nombreCompleto: string | null;
  correo: string;
  telefono: string | null;
  fechaRegistro: Date;
}

@Injectable()
export class UsuariosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  async findAll(): Promise<Usuario[]> {
    const usuarios = await this.prisma.usuario.findMany({
      where: { deletedAt: null },
      select: usuarioSelect,
      orderBy: { id: 'asc' },
    });
    return usuarios.map((usuario) => this.toResponse(usuario));
  }

  async findOne(id: number): Promise<Usuario> {
    const usuario = await this.prisma.usuario.findFirst({
      where: { id, deletedAt: null },
      select: usuarioSelect,
    });
    if (!usuario) {
      throw new NotFoundException(
        `El usuario con ID ${id} no está registrado en el sistema.`,
      );
    }
    return this.toResponse(usuario);
  }

  async create(dto: CreateUsuarioDto): Promise<Usuario> {
    const passwordHash = await this.passwordService.hashPassword(dto.password);
    try {
      const usuario = await this.prisma.$transaction((tx) =>
        tx.usuario.create({
          data: {
            ci: dto.ci.trim(),
            nombreCompleto: dto.nombreCompleto.trim(),
            email: this.normalizeEmail(dto.correo),
            telefono: dto.telefono?.trim() || null,
            passwordHash,
            roles: { connect: { codigo: 'CIUDADANO' } },
          },
          select: usuarioSelect,
        }),
      );
      return this.toResponse(usuario);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async replace(id: number, dto: CreateUsuarioDto): Promise<Usuario> {
    await this.findOne(id);
    const passwordHash = await this.passwordService.hashPassword(dto.password);
    try {
      const usuario = await this.prisma.$transaction((tx) =>
        tx.usuario.update({
          where: { id },
          data: {
            ci: dto.ci.trim(),
            nombreCompleto: dto.nombreCompleto.trim(),
            email: this.normalizeEmail(dto.correo),
            telefono: dto.telefono?.trim() || null,
            passwordHash,
          },
          select: usuarioSelect,
        }),
      );
      return this.toResponse(usuario);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async update(id: number, dto: UpdateUsuarioDto): Promise<Usuario> {
    await this.findOne(id);
    const data: Prisma.UsuarioUncheckedUpdateInput = {};
    if (dto.ci !== undefined) data.ci = dto.ci.trim();
    if (dto.nombreCompleto !== undefined) {
      data.nombreCompleto = dto.nombreCompleto.trim();
    }
    if (dto.correo !== undefined) {
      data.email = this.normalizeEmail(dto.correo);
    }
    if (dto.telefono !== undefined) {
      data.telefono = dto.telefono.trim() || null;
    }
    if (dto.password !== undefined) {
      data.passwordHash = await this.passwordService.hashPassword(dto.password);
    }

    try {
      const usuario = await this.prisma.$transaction((tx) =>
        tx.usuario.update({
          where: { id },
          data,
          select: usuarioSelect,
        }),
      );
      return this.toResponse(usuario);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    try {
      await this.prisma.$transaction((tx) =>
        tx.usuario.delete({ where: { id } }),
      );
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  private toResponse(usuario: UsuarioRecord): Usuario {
    return {
      id: usuario.id,
      ci: usuario.ci,
      nombreCompleto: usuario.nombreCompleto,
      correo: usuario.email,
      telefono: usuario.telefono,
      fechaRegistro: usuario.createdAt,
    };
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException(
          'El CI o correo electrónico ya está registrado.',
        );
      }
      if (error.code === 'P2025') {
        throw new NotFoundException(
          'El usuario solicitado no está registrado en el sistema.',
        );
      }
    }
    throw error;
  }
}
