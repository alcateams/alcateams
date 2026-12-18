-- IF NOT EXISTS: databases synced with `prisma db push` already have these columns.
-- AlterTable
ALTER TABLE "Community" ADD COLUMN IF NOT EXISTS "themeId" TEXT;

-- AlterTable
ALTER TABLE "SubGroup" ADD COLUMN IF NOT EXISTS "themeId" TEXT;
