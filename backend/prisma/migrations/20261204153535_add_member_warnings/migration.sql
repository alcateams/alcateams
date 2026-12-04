-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'WARNING';

-- AlterTable
ALTER TABLE "Notification" ALTER COLUMN "role" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Warning" (
    "id" TEXT NOT NULL,
    "communityId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "issuedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Warning_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Warning_communityId_userId_idx" ON "Warning"("communityId", "userId");

-- AddForeignKey
ALTER TABLE "Warning" ADD CONSTRAINT "Warning_communityId_fkey" FOREIGN KEY ("communityId") REFERENCES "Community"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Warning" ADD CONSTRAINT "Warning_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
