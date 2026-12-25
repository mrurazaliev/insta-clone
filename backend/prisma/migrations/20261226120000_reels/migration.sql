-- CreateEnum
CREATE TYPE "PostKind" AS ENUM ('photo', 'video');

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "kind" "PostKind" NOT NULL DEFAULT 'photo';

-- CreateTable
CREATE TABLE "ReelFile" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "kind" "PostKind" NOT NULL,
    "fileKey" TEXT NOT NULL,
    "smallKey" TEXT,
    "hasSound" BOOLEAN NOT NULL DEFAULT false,
    "ready" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "postId" TEXT,

    CONSTRAINT "ReelFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReelFile_ownerId_createdAt_idx" ON "ReelFile"("ownerId", "createdAt");

-- CreateIndex
CREATE INDEX "ReelFile_createdAt_idx" ON "ReelFile"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReelFile_postId_kind_key" ON "ReelFile"("postId", "kind");

-- AddForeignKey
ALTER TABLE "ReelFile" ADD CONSTRAINT "ReelFile_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReelFile" ADD CONSTRAINT "ReelFile_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE SET NULL ON UPDATE CASCADE;
