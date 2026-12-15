/*
  Warnings:

  - A unique constraint covering the columns `[emailVerificationTokenHash]` on the table `Professor` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Professor" ADD COLUMN     "emailVerificationExpiresAt" TIMESTAMP(3),
ADD COLUMN     "emailVerificationSentAt" TIMESTAMP(3),
ADD COLUMN     "emailVerificationTokenHash" TEXT,
ADD COLUMN     "emailVerifiedAt" TIMESTAMP(3);

-- Los profesores que ya existían se registraron antes de la verificación del mail: quedan verificados
UPDATE "Professor" SET "emailVerifiedAt" = CURRENT_TIMESTAMP;

-- CreateIndex
CREATE UNIQUE INDEX "Professor_emailVerificationTokenHash_key" ON "Professor"("emailVerificationTokenHash");
