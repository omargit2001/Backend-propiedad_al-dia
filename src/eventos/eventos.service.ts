import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ActualizarEventoDto } from './dto/actualizar-evento.dto';
import { CrearEventoDto } from './dto/crear-evento.dto';
import { Evento } from './interfaces/evento.interface';

const eventoSelect = {
  id: true,
  nombre: true,
  fecha: true,
  ubicacion: true,
} satisfies Prisma.EventoSelect;

@Injectable()
export class EventosService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<Evento[]> {
    return this.prisma.evento.findMany({
      select: eventoSelect,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number): Promise<Evento> {
    const evento = await this.prisma.evento.findUnique({
      where: { id },
      select: eventoSelect,
    });
    if (!evento) {
      throw new NotFoundException(`El evento con ID ${id} no fue encontrado.`);
    }
    return evento;
  }

  create(dto: CrearEventoDto): Promise<Evento> {
    return this.prisma.$transaction((tx) =>
      tx.evento.create({
        data: dto,
        select: eventoSelect,
      }),
    );
  }

  async replace(id: number, dto: CrearEventoDto): Promise<Evento> {
    await this.findOne(id);
    return this.prisma.$transaction((tx) =>
      tx.evento.update({
        where: { id },
        data: dto,
        select: eventoSelect,
      }),
    );
  }

  async update(id: number, dto: ActualizarEventoDto): Promise<Evento> {
    await this.findOne(id);
    return this.prisma.$transaction((tx) =>
      tx.evento.update({
        where: { id },
        data: dto,
        select: eventoSelect,
      }),
    );
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    await this.prisma.$transaction((tx) => tx.evento.delete({ where: { id } }));
  }
}
