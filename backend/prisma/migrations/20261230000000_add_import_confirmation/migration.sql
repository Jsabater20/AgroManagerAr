CREATE TABLE "ImportacionConfirmada" (
  "id" TEXT NOT NULL,
  "clave" TEXT NOT NULL,
  "organizacionId" INTEGER NOT NULL,
  "usuarioId" INTEGER NOT NULL,
  "modulo" TEXT NOT NULL,
  "huella" TEXT NOT NULL,
  "resultado" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ImportacionConfirmada_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ImportacionConfirmada_organizacionId_fkey" FOREIGN KEY ("organizacionId") REFERENCES "Organizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ImportacionConfirmada_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ImportacionConfirmada_organizacionId_usuarioId_modulo_clave_key"
  ON "ImportacionConfirmada"("organizacionId", "usuarioId", "modulo", "clave");
CREATE INDEX "ImportacionConfirmada_organizacionId_createdAt_idx"
  ON "ImportacionConfirmada"("organizacionId", "createdAt");
