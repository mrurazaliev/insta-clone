-- CreateEnum
CREATE TYPE "NoteAudience" AS ENUM ('mutual', 'close');

-- AlterEnum
ALTER TYPE "MessageKind" ADD VALUE 'note';

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "note" TEXT;

-- CreateTable
CREATE TABLE "Note" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "text" TEXT,
    "songId" TEXT,
    "audience" "NoteAudience" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Note_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Note_accountId_key" ON "Note"("accountId");

-- CreateIndex
CREATE INDEX "Note_createdAt_idx" ON "Note"("createdAt");

-- AddForeignKey
ALTER TABLE "Note" ADD CONSTRAINT "Note_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
