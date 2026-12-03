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

  const run = Date.now();
  const emailA = `e2e.a.${run}@example.com`;
  const emailB = `e2e.b.${run}@example.com`;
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
        .patch(`/api/v1/compraventas/${id}/requisitos/${requisito.id}/verificar`)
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
