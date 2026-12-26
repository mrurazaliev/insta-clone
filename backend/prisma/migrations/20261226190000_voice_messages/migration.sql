-- AlterEnum
ALTER TYPE "MessageKind" ADD VALUE 'voice';

-- CreateTable
CREATE TABLE "ChatVoice" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "fileKey" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL,
    "bars" INTEGER[],
    "ready" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "messageId" TEXT,

    CONSTRAINT "ChatVoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChatVoice_messageId_key" ON "ChatVoice"("messageId");

-- CreateIndex
CREATE INDEX "ChatVoice_ownerId_createdAt_idx" ON "ChatVoice"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "ChatVoice_createdAt_idx" ON "ChatVoice"("createdAt");

-- AddForeignKey
ALTER TABLE "ChatVoice" ADD CONSTRAINT "ChatVoice_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatVoice" ADD CONSTRAINT "ChatVoice_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;
