-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "attachmentFileId" TEXT,
ADD COLUMN     "attachmentMimeType" TEXT,
ADD COLUMN     "attachmentName" TEXT,
ADD COLUMN     "attachmentSize" INTEGER;
