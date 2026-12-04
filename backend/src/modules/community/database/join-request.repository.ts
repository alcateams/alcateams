import { database } from "../../../lib/database";
import {
  JoinRequestAlreadyPendingError,
  JoinRequestNotFoundError,
} from "../domain/community.errors";
import { MODERATION_ROLES } from "../domain/community.types";
import type { JoinRequestDecision, JoinRequestDetails } from "../domain/join-request.types";
import type { JoinRequestRepositoryPort } from "./join-request.repository.port";

const DECISION_NOTIFICATION = {
  ACCEPTED: "JOIN_REQUEST_ACCEPTED",
  REJECTED: "JOIN_REQUEST_REJECTED",
} as const satisfies Record<JoinRequestDecision, string>;

export class JoinRequestRepository implements JoinRequestRepositoryPort {
  async createAndNotifyModerators(communityId: string, userId: string): Promise<void> {
    await database.$transaction(async (tx) => {
      // A single upsert, so two simultaneous requests can't both go through: it inserts the
      // request, or re-opens a decided one, but leaves a pending one untouched (0 rows).
      const opened = await tx.$executeRaw`
        INSERT INTO "CommunityJoinRequest" ("communityId", "userId", "status", "createdAt", "updatedAt")
        VALUES (${communityId}, ${userId}, 'PENDING', NOW(), NOW())
        ON CONFLICT ("communityId", "userId") DO UPDATE
          SET "status" = 'PENDING', "createdAt" = NOW(), "updatedAt" = NOW()
          WHERE "CommunityJoinRequest"."status" <> 'PENDING'`;
      if (opened === 0) throw new JoinRequestAlreadyPendingError();

      const moderators = await tx.communityMember.findMany({
        where: { communityId, role: { in: [...MODERATION_ROLES] } },
        select: { userId: true },
      });
      await tx.notification.createMany({
        data: moderators.map((moderator) => ({
          userId: moderator.userId,
          type: "JOIN_REQUEST_RECEIVED" as const,
          communityId,
        })),
      });
    });
  }

  async listPending(communityId: string): Promise<JoinRequestDetails[]> {
    const records = await database.communityJoinRequest.findMany({
      where: { communityId, status: "PENDING" },
      include: { user: { select: { email: true, pseudo: true } } },
      orderBy: { createdAt: "asc" },
    });
    return records.map((record) => ({
      userId: record.userId,
      email: record.user.email,
      pseudo: record.user.pseudo,
      requestedAt: record.createdAt,
    }));
  }

  async findPendingCommunityIds(userId: string, communityIds: string[]): Promise<Set<string>> {
    if (communityIds.length === 0) return new Set();
    const records = await database.communityJoinRequest.findMany({
      where: { userId, status: "PENDING", communityId: { in: communityIds } },
      select: { communityId: true },
    });
    return new Set(records.map((record) => record.communityId));
  }

  async countPending(communityIds: string[]): Promise<Map<string, number>> {
    if (communityIds.length === 0) return new Map();
    const groups = await database.communityJoinRequest.groupBy({
      by: ["communityId"],
      where: { communityId: { in: communityIds }, status: "PENDING" },
      _count: { _all: true },
    });
    return new Map(groups.map((group) => [group.communityId, group._count._all]));
  }

  async decideAndNotify(
    communityId: string,
    userId: string,
    decision: JoinRequestDecision,
  ): Promise<void> {
    await database.$transaction(async (tx) => {
      // Only a pending request can be decided: when two moderators decide at the same time, the
      // second one updates no row and gets a 404 instead of overriding the first decision.
      const { count } = await tx.communityJoinRequest.updateMany({
        where: { communityId, userId, status: "PENDING" },
        data: { status: decision },
      });
      if (count === 0) throw new JoinRequestNotFoundError();

      if (decision === "ACCEPTED") {
        await tx.communityMember.createMany({
          data: [{ communityId, userId, role: "MEMBER" }],
          skipDuplicates: true,
        });
      }
      await tx.notification.create({
        data: { userId, type: DECISION_NOTIFICATION[decision], communityId },
      });
    });
  }
}
