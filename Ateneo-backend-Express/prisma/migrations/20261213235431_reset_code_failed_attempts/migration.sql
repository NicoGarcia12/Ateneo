-- AlterTable
ALTER TABLE "Professor" ADD COLUMN     "resetPasswordCodeFailedAttempts" INTEGER NOT NULL DEFAULT 0;
