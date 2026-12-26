-- CreateTable
CREATE TABLE "NotificationSeen" (
    "accountId" TEXT NOT NULL,
    "seenTo" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationSeen_pkey" PRIMARY KEY ("accountId")
);

-- AddForeignKey
ALTER TABLE "NotificationSeen" ADD CONSTRAINT "NotificationSeen_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
