ALTER TABLE "Animal" ADD COLUMN "caravana" TEXT;

CREATE UNIQUE INDEX "Animal_organizacionId_caravana_key"
ON "Animal"("organizacionId", "caravana");
