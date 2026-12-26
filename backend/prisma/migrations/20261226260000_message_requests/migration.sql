-- AlterTable
ALTER TABLE "Chat" ADD COLUMN     "isDeclined" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "waitsForId" TEXT;

-- CreateIndex
CREATE INDEX "Chat_waitsForId_idx" ON "Chat"("waitsForId");

-- AddForeignKey
ALTER TABLE "Chat" ADD CONSTRAINT "Chat_waitsForId_fkey" FOREIGN KEY ("waitsForId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Chats that wait for a first answer by the rule of 008 become requests: only a stranger of a private account has written.
UPDATE "Chat" c SET "waitsForId" = owner.id
FROM "Account" owner
WHERE owner.id IN (c."firstId", c."secondId") AND owner."isPrivate"
  AND EXISTS (SELECT 1 FROM "Message" m WHERE m."chatId" = c.id AND m."authorId" <> owner.id)
  AND NOT EXISTS (SELECT 1 FROM "Message" m WHERE m."chatId" = c.id AND m."authorId" = owner.id)
  AND NOT EXISTS (
    SELECT 1 FROM "Follow" f
    WHERE f."followedId" = owner.id AND f."followerId" = CASE WHEN c."firstId" = owner.id THEN c."secondId" ELSE c."firstId" END
  );
