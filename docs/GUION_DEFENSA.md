# Guion de defensa — Propiedad al Día (Backend)

Proyecto Integrador de Tecnologías Web 1. Este documento es una guía práctica para
demostrar el sistema y responder las preguntas técnicas más probables.

## 1. Datos de la entrega

| Elemento | Valor |
|---|---|
| Repositorio | `https://github.com/omargit2001/Backend-propiedad_al_dia` |
| Rama | `main` |
| Stack | NestJS 12 + TypeScript + Prisma 7 + PostgreSQL 17 |
| Documentación interactiva | `http://localhost:3001/api/v1/docs` |
| Salud | `http://localhost:3001/api/v1/health` |
| Entrega | jueves 3-dic-2026, 17:00 |
| Defensa | viernes 4-dic-2026, 16:45 |

## 2. Arranque reproducible (3 comandos)

```bash
cp .env.example .env      # completar JWT_SECRET, SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD
docker compose up -d --build
docker compose run --rm seed
```

La API queda en `http://localhost:3001/api/v1`. `migrate` aplica las migraciones y
la API espera a que termine; `seed` es idempotente y se puede repetir.

Verificación rápida:

```bash
curl -s http://localhost:3001/api/v1/health
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3001/api/v1/docs
```

## 3. Credenciales de prueba

- **Administrador:** el definido en `.env` (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`).
- **Ciudadano:** se crea con `POST /auth/registro` y recibe el rol `CIUDADANO`.
- **Profesional:** se crea igual y el `ADMIN` le asigna el rol con
  `PATCH /usuarios/:id/roles` y `{"codigos":["PROFESIONAL"]}`.
- **Cuenta técnica:** `legacy-migration@invalid.local` existe por la migración
  inicial, no tiene roles y su contraseña está deshabilitada.

> No mostrar el contenido de `.env` durante la defensa.

## 4. Guion de demostración (12–15 minutos)

### 0:00 — Contexto (1 min)
- Problema: centralizar el catálogo de trámites y el seguimiento de compraventas
  del Registro Público de Derechos Reales.
- Arquitectura: API REST modular en NestJS, PostgreSQL con Prisma, JWT + RBAC,
  borrado lógico y auditoría.
- Todo corre con Docker Compose: `db`, `migrate`, `app` y `seed`.

### 1:00 — Swagger y salud (1 min)
- Abrir `http://localhost:3001/api/v1/docs`.
- Mostrar `GET /health` y explicar que consulta la base.
- Señalar el candado Bearer y los DTOs documentados.

### 2:00 — Autenticación (2 min)
- `POST /auth/registro` con un correo nuevo.
- `POST /auth/login` y copiar el `access_token`.
- Explicar: Argon2id, JWT de 1 hora, emisor/audiencia, rate limit 10/min en
  login y registro.

### 4:00 — Catálogo de trámites (2 min)
- `GET /tramites?search=identidad&modalidad=PRESENCIAL`.
- `GET /tramites/1` y mostrar requisitos, pasos, documentos y oficina. Anota los
  IDs de requisitos que devuelve (en una base recién sembrada son `1,2,3,4,5`).
- `POST /tramites/1/verificar-requisitos` con todos menos el último:
  `{"requisitosCumplidosIds":[1,2,3,4],"fechaInicio":"2026-12-02"}`. El resultado
  indica que falta el último requisito y `aptoParaIniciar: false`.
- Repetir con todos (`[1,2,3,4,5]`) para mostrar `aptoParaIniciar: true` y la
  fecha estimada de entrega en días hábiles.

### 6:00 — Escritura y auditoría (2 min)
- Con token `ADMIN`, `PATCH /tramites/1` cambiando solo el título.
- Mostrar que un `PUT` sin listas **conserva** requisitos, pasos y oficinas.
- Explicar el `AuditLog`: acción, usuario, datos anteriores/nuevos y redacción de
  campos sensibles.

### 8:00 — Compraventa (3 min)
- `POST /compraventas` con vendedor, comprador, folio y monto.
- Mostrar los 5 requisitos base creados automáticamente.
- Verificar cada requisito con `presentoOriginal: true` y `cantidadFotocopias: 2`.
- `PATCH /compraventas/:id/avanzar-etapa` a `INSCRIPCION_RAPIDA`.
- Explicar la bitácora y el borrado lógico.

### 11:00 — Direcciones y GPS (1 min)
- Crear una dirección con un `municipioId` real (por ejemplo `4`, Sucre).
- Mostrar que otro usuario recibe `404` al intentar leerla (control IDOR).
- `GET /direcciones/CHQ-SUCRE-CENTRAL/ruta-gps?origenLatitud=-19.0333&origenLongitud=-65.2627&modo=driving`
  con el token del administrador. La oficina sembrada ya tiene coordenadas.
- Explicar OSRM y el respaldo Haversine (distancia, duración, `geometriaGeoJson`,
  `pasosNavegacion` y enlace de Google Maps).

### 12:00 — Seguridad y cierre (2 min)
- RBAC: roles `ADMIN`, `CIUDADANO`, `PROFESIONAL`; permisos `compraventas:*`.
- Helmet, CORS, rate limit y validación global con `whitelist`.
- Borrado lógico en trámites, compraventas, direcciones, usuarios y suscripciones.
- Pruebas: **96 unitarias + 1 e2e**, lint y build en verde.
- Repositorio limpio, `.env` fuera de Git y `.env.example` incluido.

## 5. Comandos de referencia

Definir variables de sesión (no imprimir el token). Exporta las credenciales del
administrador desde `.env` o escríbelas manualmente:

```bash
export SEED_ADMIN_EMAIL='...'
export SEED_ADMIN_PASSWORD='...'
BASE=http://localhost:3001/api/v1
ADMIN_TOKEN=$(curl -s -X POST "$BASE/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$SEED_ADMIN_EMAIL\",\"password\":\"$SEED_ADMIN_PASSWORD\"}" \
  | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).access_token")
```

Trámites:

```bash
curl -s "$BASE/tramites?search=identidad&modalidad=PRESENCIAL"
curl -s "$BASE/tramites/1"

# Obtener los IDs de requisitos del trámite 1
REQ_IDS=$(curl -s "$BASE/tramites/1" -H "Authorization: Bearer $ADMIN_TOKEN" \
  | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).requisitos.map(r=>r.id).join(',')")

curl -s -X POST "$BASE/tramites/1/verificar-requisitos" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"requisitosCumplidosIds\":[$REQ_IDS],\"fechaInicio\":\"2026-12-02\"}"
```

Compraventa:

```bash
curl -s -X POST "$BASE/compraventas" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "folioReal":"1.01.1.01.0001234",
    "vendedorNombre":"Juan Pérez",
    "vendedorDocumento":"1234567",
    "compradorNombre":"María López",
    "compradorDocumento":"7654321",
    "esBienGanancial":false,
    "conApoderado":false,
    "montoArancel":1250.50
  }'
```

Direcciones:

```bash
curl -s -X POST "$BASE/direcciones" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"municipioId":4,"zonaOComunidad":"Centro","calleOAvenida":"Av. Venezuela","numeroPuerta":"123"}'

curl -s "$BASE/direcciones/CHQ-SUCRE-CENTRAL/ruta-gps?origenLatitud=-19.0333&origenLongitud=-65.2627&modo=driving" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

## 6. Preguntas probables y respuestas

**¿Por qué NestJS?**
Arquitectura modular por dominio, inyección de dependencias, validación declarativa
con DTOs y generación automática de Swagger.

**¿Por qué Prisma?**
Tipado fuerte del esquema, migraciones versionadas y una extensión propia para
borrado lógico y auditoría sin repetir código en cada servicio.

**¿Cómo se protege la API?**
JWT con expiración, guards de autenticación y roles, validación global, Helmet,
CORS, rate limiting y aislamiento por propietario en direcciones y compraventas.

**¿Qué es el borrado lógico?**
Las filas no se eliminan: se marca `deletedAt` y las consultas normales las
excluyen. Se puede restaurar y queda registro en `AuditLog`.

**¿Cómo se calcula la fecha de entrega?**
Se suman días hábiles (lunes a viernes) al plazo del trámite o a la fecha de inicio
indicada, omitiendo fines de semana.

**¿Qué queda en memoria?**
Observaciones, tareas y eventos. Está documentado en el README como deuda técnica;
el resto del dominio principal persiste en PostgreSQL.

**¿Cómo se reproducen los datos?**
`docker compose down -v` elimina el volumen; `up -d --build` y `seed` reconstruyen
el catálogo, roles y administrador desde cero.

## 7. Checklist antes de entregar

- [ ] `docker compose down -v && docker compose up -d --build` funciona.
- [ ] `docker compose run --rm seed` termina sin errores.
- [ ] `GET /health` responde `200`.
- [ ] Swagger abre y muestra todos los endpoints.
- [ ] Login del administrador devuelve token.
- [ ] `npm test -- --runInBand` pasa (96 tests).
- [ ] `npm run lint` y `npm run build` pasan.
- [ ] `git status` limpio y `origin/main` actualizado.
- [ ] `.env` no está en Git; `.env.example` sí.
- [ ] README con instrucciones reproducibles y usuarios de prueba.
