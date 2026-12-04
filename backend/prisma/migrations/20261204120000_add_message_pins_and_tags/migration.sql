-- CreateEnum
CREATE TYPE "TagSource" AS ENUM ('USER', 'AI');

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "pinnedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "MessageTag" (
    "messageId" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "source" "TagSource" NOT NULL DEFAULT 'USER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageTag_pkey" PRIMARY KEY ("messageId","tag")
);

-- CreateIndex
CREATE INDEX "MessageTag_tag_idx" ON "MessageTag"("tag");

-- AddForeignKey
ALTER TABLE "MessageTag" ADD CONSTRAINT "MessageTag_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
