# syntax=docker/dockerfile:1.7

# ---------------------------------------------------------------------------
# Base: Node LTS + OpenSSL (requerido por Prisma)
# ---------------------------------------------------------------------------
FROM node:24-bookworm-slim AS base
ENV NODE_ENV=production \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# ---------------------------------------------------------------------------
# Dependencias de desarrollo (necesarias para compilar y para Prisma CLI)
# ---------------------------------------------------------------------------
FROM base AS deps
ENV NODE_ENV=development
COPY package.json package-lock.json ./
RUN npm ci

# ---------------------------------------------------------------------------
# Compilación: genera el cliente Prisma y compila NestJS
# ---------------------------------------------------------------------------
FROM deps AS build
COPY prisma.config.ts tsconfig.json tsconfig.build.json nest-cli.json ./
COPY prisma ./prisma
COPY src ./src
RUN npx prisma generate && npm run build

# ---------------------------------------------------------------------------
# Dependencias de producción (sin CLI de Prisma ni herramientas de test)
# ---------------------------------------------------------------------------
FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---------------------------------------------------------------------------
# Runtime: imagen mínima para ejecutar la API
# ---------------------------------------------------------------------------
FROM base AS runtime
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
