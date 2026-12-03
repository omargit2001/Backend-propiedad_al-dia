import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateObservacionDto } from './dto/create-observacion.dto';
import { UpdateObservacionDto } from './dto/update-observacion.dto';

const observacionInclude = {
  autor: { select: { id: true, email: true } },
} satisfies Prisma.ObservacionInclude;

export type Observacion = Prisma.ObservacionGetPayload<{
  include: typeof observacionInclude;
}>;

@Injectable()
export class ObservacionesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(tramiteId?: number): Promise<Observacion[]> {
    return this.prisma.observacion.findMany({
      where: tramiteId === undefined ? undefined : { tramiteId },
      include: observacionInclude,
      orderBy: { fechaCreacion: 'desc' },
    });
  }

  async findOne(id: number): Promise<Observacion> {
    const observacion = await this.prisma.observacion.findUnique({
      where: { id },
      include: observacionInclude,
    });
    if (!observacion) {
      throw new NotFoundException(
        `La observación con ID ${id} no fue encontrada.`,
      );
    }
    return observacion;
  }

  async create(
    dto: CreateObservacionDto,
    autorId: number,
  ): Promise<Observacion> {
    await this.assertTramiteExists(dto.tramiteId);
    return this.prisma.$transaction((tx) =>
      tx.observacion.create({
        data: {
          tramiteId: dto.tramiteId,
          descripcion: dto.descripcion,
          resuelta: dto.resuelta ?? false,
          autorId,
        },
        include: observacionInclude,
      }),
    );
  }

  async replace(id: number, dto: CreateObservacionDto): Promise<Observacion> {
    await this.findOne(id);
    await this.assertTramiteExists(dto.tramiteId);
    return this.prisma.$transaction((tx) =>
      tx.observacion.update({
        where: { id },
        data: {
          tramiteId: dto.tramiteId,
          descripcion: dto.descripcion,
          resuelta: dto.resuelta ?? false,
        },
        include: observacionInclude,
      }),
    );
  }

  async update(id: number, dto: UpdateObservacionDto): Promise<Observacion> {
    const observacion = await this.findOne(id);
    if (dto.tramiteId !== undefined) {
      await this.assertTramiteExists(dto.tramiteId);
    }
    if (Object.keys(dto).length === 0) {
      return observacion;
    }
    return this.prisma.$transaction((tx) =>
      tx.observacion.update({
        where: { id },
        data: dto,
        include: observacionInclude,
      }),
    );
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    await this.prisma.$transaction((tx) =>
      tx.observacion.delete({ where: { id } }),
    );
  }

  private async assertTramiteExists(tramiteId: number): Promise<void> {
    const tramite = await this.prisma.tramite.findUnique({
      where: { id: tramiteId },
      select: { id: true },
    });
    if (!tramite) {
      throw new NotFoundException(
        `El trámite con ID ${tramiteId} no fue encontrado.`,
      );
    }
  }
}
