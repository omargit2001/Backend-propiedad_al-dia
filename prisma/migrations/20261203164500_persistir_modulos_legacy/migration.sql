ALTER TABLE "Usuario"
ADD COLUMN "ci" VARCHAR(15),
ADD COLUMN "nombreCompleto" VARCHAR(200);

CREATE UNIQUE INDEX "Usuario_ci_key" ON "Usuario"("ci");

CREATE TABLE "Tarea" (
    "id" SERIAL NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "completada" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Tarea_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Evento" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "fecha" VARCHAR(50) NOT NULL,
    "ubicacion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Evento_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Observacion" (
    "id" SERIAL NOT NULL,
    "tramiteId" INTEGER NOT NULL,
    "autorId" INTEGER NOT NULL,
    "descripcion" TEXT NOT NULL,
    "resuelta" BOOLEAN NOT NULL DEFAULT false,
    "fechaCreacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Observacion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Observacion_tramiteId_idx" ON "Observacion"("tramiteId");
CREATE INDEX "Observacion_autorId_idx" ON "Observacion"("autorId");

ALTER TABLE "Observacion"
ADD CONSTRAINT "Observacion_tramiteId_fkey"
FOREIGN KEY ("tramiteId") REFERENCES "Tramite"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Observacion"
ADD CONSTRAINT "Observacion_autorId_fkey"
FOREIGN KEY ("autorId") REFERENCES "Usuario"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
