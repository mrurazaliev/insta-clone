-- CreateTable
CREATE TABLE "CloseFriend" (
    "friendId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,

    CONSTRAINT "CloseFriend_pkey" PRIMARY KEY ("friendId","ownerId")
);

-- CreateTable
CREATE TABLE "Instant" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "requestId" TEXT,
    "fileKey" TEXT NOT NULL,
    "ready" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "Instant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstantRecipient" (
    "instantId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3),
    "openRequest" TEXT,

    CONSTRAINT "InstantRecipient_pkey" PRIMARY KEY ("instantId","accountId")
);

-- CreateIndex
CREATE INDEX "CloseFriend_ownerId_idx" ON "CloseFriend"("ownerId");

-- CreateIndex
CREATE INDEX "Instant_authorId_createdAt_idx" ON "Instant"("authorId", "createdAt");

-- CreateIndex
CREATE INDEX "Instant_createdAt_idx" ON "Instant"("createdAt");

-- CreateIndex
CREATE INDEX "Instant_sentAt_idx" ON "Instant"("sentAt");

-- CreateIndex
CREATE UNIQUE INDEX "Instant_authorId_requestId_key" ON "Instant"("authorId", "requestId");

-- CreateIndex
CREATE INDEX "InstantRecipient_accountId_openedAt_idx" ON "InstantRecipient"("accountId", "openedAt");

-- AddForeignKey
ALTER TABLE "CloseFriend" ADD CONSTRAINT "CloseFriend_friendId_ownerId_fkey" FOREIGN KEY ("friendId", "ownerId") REFERENCES "Follow"("followerId", "followedId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Instant" ADD CONSTRAINT "Instant_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstantRecipient" ADD CONSTRAINT "InstantRecipient_instantId_fkey" FOREIGN KEY ("instantId") REFERENCES "Instant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstantRecipient" ADD CONSTRAINT "InstantRecipient_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

