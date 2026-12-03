import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { PrismaService } from './../src/prisma/prisma.service';

describe('API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let adminToken: string;
  let tokenA: string;
  let tokenB: string;
  let municipioId: number;
  let tramiteId: number;
  let direccionId: number;
  let compraventaId: number | undefined;
  let tareaId: number | undefined;
  let eventoId: number | undefined;
  let observacionId: number | undefined;

  const run = Date.now();
  const emailA = `e2e.a.${run}@example.com`;
  const emailB = `e2e.b.${run}@example.com`;
  const adminCreatedUserEmail = `e2e.admin-created.${run}@example.com`;
  const password = 'E2eCiudadano123!';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    const config = app.get(ConfigService);
    const adminEmail = config.get<string>('SEED_ADMIN_EMAIL');
    const adminPassword = config.get<string>('SEED_ADMIN_PASSWORD');
    if (!adminEmail || !adminPassword) {
      throw new Error(
        'Define SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD en .env para ejecutar los e2e.',
      );
    }

    const municipio = await prisma.ubicacion.findFirst({
      where: { tipo: 'MUNICIPIO', nombre: 'Sucre' },
      select: { id: true },
    });
    if (!municipio) {
      throw new Error(
        'No se encontró el municipio Sucre. Ejecuta `npm run db:seed` antes de los e2e.',
      );
    }
    municipioId = municipio.id;

    const tramite = await prisma.tramite.findFirst({
      where: { codigo: 1 },
      select: { id: true },
    });
    if (!tramite) {
      throw new Error(
        'No se encontró el trámite sembrado. Ejecuta `npm run db:seed` antes de los e2e.',
      );
    }
    tramiteId = tramite.id;

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password: adminPassword })
      .expect(200);
    adminToken = adminLogin.body.access_token;

    await request(app.getHttpServer())
      .post('/api/v1/auth/registro')
      .send({ email: emailA, password })
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/v1/auth/registro')
      .send({ email: emailB, password })
      .expect(201);

    tokenA = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: emailA, password })
        .expect(200)
    ).body.access_token;
    tokenB = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: emailB, password })
        .expect(200)
    ).body.access_token;

    const direccion = await request(app.getHttpServer())
      .post('/api/v1/direcciones')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        municipioId,
        zonaOComunidad: 'Centro',
        calleOAvenida: 'Calle de B',
      })
      .expect(201);
    direccionId = direccion.body.id;
  });

  afterAll(async () => {
    try {
      if (prisma) {
        // Los endpoints borran con soft delete. Para no dejar basura de
        // prueba en la base usamos SQL directo, que no pasa por la extensión.
        if (compraventaId !== undefined) {
          await prisma.$executeRaw`DELETE FROM "TramiteCompraventa" WHERE "id" = ${compraventaId}`;
        }
        if (observacionId !== undefined) {
          await prisma.$executeRaw`DELETE FROM "Observacion" WHERE "id" = ${observacionId}`;
        }
        if (tareaId !== undefined) {
          await prisma.$executeRaw`DELETE FROM "AuditLog" WHERE "entity" = 'Tarea' AND "entityId" = ${String(tareaId)}`;
          await prisma.$executeRaw`DELETE FROM "Tarea" WHERE "id" = ${tareaId}`;
        }
        if (eventoId !== undefined) {
          await prisma.$executeRaw`DELETE FROM "Evento" WHERE "id" = ${eventoId}`;
        }
        await prisma.$executeRaw`DELETE FROM "Usuario" WHERE "email" = ${adminCreatedUserEmail}`;
        await prisma.$executeRaw`DELETE FROM "Usuario" WHERE "email" IN (${emailA}, ${emailB})`;
      }
    } finally {
      await app?.close();
    }
  });

  it('GET /api/v1 responde 200', () => {
    return request(app.getHttpServer())
      .get('/api/v1')
      .expect(200)
      .expect('Hello World!');
  });

  it('GET /api/v1/health responde 200 con estado ok', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(response.body.status).toBe('ok');
    expect(typeof response.body.timestamp).toBe('string');
  });

  it('GET /api/v1/tramites sin token responde 401', () => {
    return request(app.getHttpServer()).get('/api/v1/tramites').expect(401);
  });

  it('POST /api/v1/auth/login con credenciales inválidas responde 401', () => {
    return request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'nadie@example.com', password: 'Incorrecta123!' })
      .expect(401);
  });

  it('POST /api/v1/auth/login con credenciales válidas responde 200 y un token', async () => {
    const config = app.get(ConfigService);
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: config.get<string>('SEED_ADMIN_EMAIL'),
        password: config.get<string>('SEED_ADMIN_PASSWORD'),
      })
      .expect(200);

    expect(typeof response.body.access_token).toBe('string');
  });

  it('GET /api/v1/tramites con token responde 200', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/tramites')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(response.body.data)).toBe(true);
  });

  it('GET /api/v1/tramites/:id incluye requisitos', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/tramites/${tramiteId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(response.body.requisitos)).toBe(true);
    expect(response.body.requisitos.length).toBeGreaterThan(0);
  });

  it('POST /api/v1/tramites/:id/verificar-requisitos responde 201', async () => {
    const detalle = await request(app.getHttpServer())
      .get(`/api/v1/tramites/${tramiteId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const ids = detalle.body.requisitos.map(
      (requisito: { id: number }) => requisito.id,
    );

    const response = await request(app.getHttpServer())
      .post(`/api/v1/tramites/${tramiteId}/verificar-requisitos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        requisitosCumplidosIds: ids,
        fechaInicio: new Date().toISOString().slice(0, 10),
      })
      .expect(201);

    expect(response.body.aptoParaIniciar).toBe(true);
    expect(typeof response.body.fechaEstimadaEntrega).toBe('string');
  });

  it('B puede leer su propia dirección', () => {
    return request(app.getHttpServer())
      .get(`/api/v1/direcciones/${direccionId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
  });

  it('A no puede leer la dirección de B', () => {
    return request(app.getHttpServer())
      .get(`/api/v1/direcciones/${direccionId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(404);
  });

  it('A no puede editar la dirección de B', () => {
    return request(app.getHttpServer())
      .patch(`/api/v1/direcciones/${direccionId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ zonaOComunidad: 'Intento ajeno' })
      .expect(404);
  });

  it('A no puede borrar la dirección de B', () => {
    return request(app.getHttpServer())
      .delete(`/api/v1/direcciones/${direccionId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(404);
  });

  it('A no ve la dirección de B en su listado', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/direcciones')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    expect(
      response.body.some(
        (direccion: { id: number }) => direccion.id === direccionId,
      ),
    ).toBe(false);
  });

  it('solo ADMIN puede acceder al CRUD legacy de observaciones', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/observaciones')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/observaciones')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('persiste tareas, eventos y observaciones en PostgreSQL', async () => {
    const tarea = await request(app.getHttpServer())
      .post('/api/v1/tareas')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ titulo: 'Tarea e2e', descripcion: 'Registro persistente' })
      .expect(201);
    tareaId = tarea.body.id as number;

    const auditoriaCreacion = await prisma.auditLog.findFirst({
      where: {
        entity: 'Tarea',
        entityId: String(tareaId),
        action: 'CREATE',
      },
      include: { user: { select: { email: true } } },
    });
    expect(auditoriaCreacion?.user?.email).toBe(emailA);

    await request(app.getHttpServer())
      .patch(`/api/v1/tareas/${tareaId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ titulo: 'Tarea e2e actualizada' })
      .expect(200);

    const auditoriaActualizacion = await prisma.auditLog.findFirst({
      where: {
        entity: 'Tarea',
        entityId: String(tareaId),
        action: 'UPDATE',
      },
      include: { user: { select: { email: true } } },
    });
    expect(auditoriaActualizacion?.user?.email).toBe(emailA);

    const lecturaTarea = await request(app.getHttpServer())
      .get(`/api/v1/tareas/${tareaId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(lecturaTarea.body.titulo).toBe('Tarea e2e actualizada');

    const evento = await request(app.getHttpServer())
      .post('/api/v1/eventos')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        nombre: 'Evento e2e',
        fecha: '2026-12-20',
        ubicacion: 'Auditorio',
      })
      .expect(201);
    eventoId = evento.body.id as number;

    const lecturaEvento = await request(app.getHttpServer())
      .get(`/api/v1/eventos/${eventoId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(lecturaEvento.body.fecha).toBe('2026-12-20');

    const observacion = await request(app.getHttpServer())
      .post('/api/v1/observaciones')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tramiteId, descripcion: 'Observación e2e' })
      .expect(201);
    observacionId = observacion.body.id as number;
    expect(observacion.body.autor.email).toBeDefined();

    const lecturaObservacion = await request(app.getHttpServer())
      .get(`/api/v1/observaciones/${observacionId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(lecturaObservacion.body.descripcion).toBe('Observación e2e');
  });

  it('administra usuarios usando el modelo persistente y sin devolver hashes', async () => {
    const usuario = await request(app.getHttpServer())
      .post('/api/v1/usuarios')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ci: String(run).slice(-8),
        nombreCompleto: 'Usuario E2E',
        correo: adminCreatedUserEmail,
        telefono: '70000002',
        password: 'UsuarioE2e123!',
      })
      .expect(201);

    expect(usuario.body).not.toHaveProperty('passwordHash');
    expect(usuario.body.correo).toBe(adminCreatedUserEmail);

    await request(app.getHttpServer())
      .get(`/api/v1/usuarios/${usuario.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('completa el flujo de una compraventa', async () => {
    const crear = await request(app.getHttpServer())
      .post('/api/v1/compraventas')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        folioReal: '1.01.1.01.0001234',
        vendedorNombre: 'Juan Pérez',
        vendedorDocumento: '1234567',
        compradorNombre: 'María López',
        compradorDocumento: '7654321',
        esBienGanancial: false,
        conApoderado: false,
        montoArancel: 1250.5,
      })
      .expect(201);

    const id = crear.body.id as number;
    compraventaId = id;
    expect(crear.body.estado).toBe('VENTANILLA_INFORMACIONES');

    const detalle = await request(app.getHttpServer())
      .get(`/api/v1/compraventas/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const requisitos = detalle.body.requisitos as Array<{ id: number }>;
    expect(requisitos).toHaveLength(5);

    for (const requisito of requisitos) {
      await request(app.getHttpServer())
        .patch(
          `/api/v1/compraventas/${id}/requisitos/${requisito.id}/verificar`,
        )
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          presentoOriginal: true,
          cantidadFotocopias: 2,
          verificado: true,
        })
        .expect(200);
    }

    const avanzar = await request(app.getHttpServer())
      .patch(`/api/v1/compraventas/${id}/avanzar-etapa`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'INSCRIPCION_RAPIDA' })
      .expect(200);
    expect(avanzar.body.estado).toBe('INSCRIPCION_RAPIDA');

    await request(app.getHttpServer())
      .delete(`/api/v1/compraventas/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/api/v1/compraventas/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('no aplica rate limit en el entorno de pruebas', async () => {
    // 12 intentos superan el límite de 10/min del login: si el throttler
    // estuviera activo, alguno devolvería 429 en vez de 401.
    for (let i = 0; i < 12; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'nadie@example.com', password: 'Incorrecta123!' })
        .expect(401);
    }
  });
});
