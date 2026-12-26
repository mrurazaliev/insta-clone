-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('spam', 'bullying', 'violence', 'nudity', 'other');

-- CreateTable
CREATE TABLE "Report" (
    "postId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("postId","accountId")
);

-- CreateIndex
CREATE INDEX "Report_accountId_idx" ON "Report"("accountId");

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
