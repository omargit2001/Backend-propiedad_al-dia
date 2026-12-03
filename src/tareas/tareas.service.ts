import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ActualizarTareaDto } from './dto/actualizar-tarea.dto';
import { CrearTareaDto } from './dto/crear-tarea.dto';
import { Tarea } from './interfaces/tarea.interface';

const tareaSelect = {
  id: true,
  titulo: true,
  descripcion: true,
  completada: true,
} satisfies Prisma.TareaSelect;

@Injectable()
export class TareasService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<Tarea[]> {
    return this.prisma.tarea.findMany({
      select: tareaSelect,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number): Promise<Tarea> {
    const tarea = await this.prisma.tarea.findUnique({
      where: { id },
      select: tareaSelect,
    });
    if (!tarea) {
      throw new NotFoundException(`La tarea con ID ${id} no fue encontrada.`);
    }
    return tarea;
  }

  create(dto: CrearTareaDto): Promise<Tarea> {
    return this.prisma.$transaction((tx) =>
      tx.tarea.create({
        data: dto,
        select: tareaSelect,
      }),
    );
  }

  async replace(id: number, dto: CrearTareaDto): Promise<Tarea> {
    await this.findOne(id);
    return this.prisma.$transaction((tx) =>
      tx.tarea.update({
        where: { id },
        data: {
          titulo: dto.titulo,
          descripcion: dto.descripcion,
          completada: false,
        },
        select: tareaSelect,
      }),
    );
  }

  async update(id: number, dto: ActualizarTareaDto): Promise<Tarea> {
    await this.findOne(id);
    return this.prisma.$transaction((tx) =>
      tx.tarea.update({
        where: { id },
        data: dto,
        select: tareaSelect,
      }),
    );
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    await this.prisma.$transaction((tx) => tx.tarea.delete({ where: { id } }));
  }
}
