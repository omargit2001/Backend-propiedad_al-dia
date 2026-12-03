import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { TramitesModule } from "./tramites/tramites.module";
import { UsuariosModule } from "./usuarios/usuarios.module";
import { ObservacionesModule } from "./observaciones/observaciones.module";
import { DireccionesModule } from "./direcciones/direcciones.module";
import { TareasModule } from "./tareas/tareas.module";
import { EventosModule } from "./eventos/eventos.module";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./auth/auth.module.js";
import { CompraventasModule } from "./compraventas/compraventas.module.js";
import { AuditUserInterceptor } from "./common/interceptors/audit-user.interceptor.js";
import { RolesModule } from "./roles/roles.module.js";
import { UbicacionesModule } from "./ubicaciones/ubicaciones.module.js";
import { InstitucionesModule } from "./instituciones/instituciones.module.js";
import { HealthController } from "./health/health.controller.js";

// En las pruebas e2e el rate limit se desactiva para que los flujos no
// dependan de la ventana de 60 segundos. En cualquier otro entorno sigue
// activo salvo que se indique explícitamente lo contrario.
const rateLimitEnabled = process.env.RATE_LIMIT_ENABLED !== "false";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 100,
      },
    ]),
    PrismaModule,
    AuthModule,
    TramitesModule,
    UsuariosModule,
    ObservacionesModule,
    DireccionesModule,
    TareasModule,
    EventosModule,
    CompraventasModule,
    RolesModule,
    UbicacionesModule,
    InstitucionesModule,
  ],
  controllers: [AppController, HealthController],
  providers: [
    AppService,
    ...(rateLimitEnabled
      ? [{ provide: APP_GUARD, useClass: ThrottlerGuard }]
      : []),
    { provide: APP_INTERCEPTOR, useClass: AuditUserInterceptor },
  ],
})
export class AppModule {}
