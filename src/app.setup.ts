import { INestApplication, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { PrismaExceptionFilter } from './prisma/prisma-exception.filter';

/**
 * Configuración global compartida entre `main.ts` y las pruebas e2e.
 * Mantener aquí helmet, CORS, filtros, pipes y el prefijo evita que el
 * entorno de pruebas se comporte distinto al de producción.
 */
export function configureApp(app: INestApplication): void {
  app.use(helmet({ contentSecurityPolicy: false }));
  app.enableCors();
  app.useGlobalFilters(new PrismaExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.setGlobalPrefix('api/v1');
}
