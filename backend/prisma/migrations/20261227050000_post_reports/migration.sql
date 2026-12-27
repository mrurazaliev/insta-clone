-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('spam', 'bullying', 'violence', 'nudity', 'other');

-- CreateTable
CREATE TABLE "PostReport" (
    "postId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostReport_pkey" PRIMARY KEY ("postId","accountId")
);

-- CreateIndex
CREATE INDEX "PostReport_accountId_idx" ON "PostReport"("accountId");

-- AddForeignKey
ALTER TABLE "PostReport" ADD CONSTRAINT "PostReport_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostReport" ADD CONSTRAINT "PostReport_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
