-- CreateTable
CREATE TABLE "PostVideo" (
    "photoId" TEXT NOT NULL,
    "fileKey" TEXT NOT NULL,
    "hasSound" BOOLEAN NOT NULL,
    "ready" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostVideo_pkey" PRIMARY KEY ("photoId")
);

-- AddForeignKey
ALTER TABLE "PostVideo" ADD CONSTRAINT "PostVideo_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "Photo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
