-- CreateTable
CREATE TABLE "SubGroupMember" (
    "subGroupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubGroupMember_pkey" PRIMARY KEY ("subGroupId","userId")
);

-- CreateIndex
CREATE INDEX "SubGroupMember_userId_idx" ON "SubGroupMember"("userId");

-- AddForeignKey
ALTER TABLE "SubGroupMember" ADD CONSTRAINT "SubGroupMember_subGroupId_fkey" FOREIGN KEY ("subGroupId") REFERENCES "SubGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubGroupMember" ADD CONSTRAINT "SubGroupMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: existing members are already in every bubble, so enroll them in every sub-group.
INSERT INTO "SubGroupMember" ("subGroupId","userId") SELECT sg."id", cm."userId" FROM "SubGroup" sg JOIN "CommunityMember" cm ON cm."communityId" = sg."communityId";
