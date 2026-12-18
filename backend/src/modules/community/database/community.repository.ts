import { Prisma } from "../../../generated/prisma/client";
import { database } from "../../../lib/database";
import type { Community } from "../domain/community.entity";
import {
  AlreadyMemberError,
  AlreadySubGroupMemberError,
  CommunityNameAlreadyTakenError,
  CommunityNotFoundError,
  GeneralChannelAlreadyExistsError,
  MemberNotFoundError,
  NotCommunityMemberError,
} from "../domain/community.errors";
import type {
  CommunityMemberDetails,
  CommunityRole,
  CreateSubGroupProps,
  MemberActivity,
} from "../domain/community.types";
import { toEntity, toPersistence } from "./community.mapper";
import type { CommunityRepositoryPort, CommunityWithRole } from "./community.repository.port";

const UNIQUE_CONSTRAINT_VIOLATION = "P2002";
const FOREIGN_KEY_VIOLATION = "P2003";
const RECORD_NOT_FOUND = "P2025";
const COMMUNITY_NAME_CONSTRAINT = "Community_name_key";

// The general channel first (enum declaration order), then sub-groups in creation order.
const INCLUDE_SUB_GROUPS = {
  subGroups: { orderBy: [{ kind: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.CommunityInclude;

export class CommunityRepository implements CommunityRepositoryPort {
  async save(community: Community, creatorId: string): Promise<Community> {
    try {
      // A single nested create is wrapped in an implicit transaction by Prisma, so the
      // community, its sub-groups and the creator's moderator membership are written atomically.
      const data = toPersistence(community);
      const record = await database.community.create({
        data: {
          ...data,
          subGroups: {
            create: data.subGroups.create.map((subGroup) => ({
              ...subGroup,
              members: { create: { userId: creatorId } },
            })),
          },
          members: { create: { userId: creatorId, role: "MODERATOR" } },
        },
        include: INCLUDE_SUB_GROUPS,
      });
      return toEntity(record);
    } catch (error) {
      throw this.translatePersistenceError(error);
    }
  }

  async findByName(name: string): Promise<Community | null> {
    const record = await database.community.findUnique({
      where: { name },
      include: INCLUDE_SUB_GROUPS,
    });
    return record ? toEntity(record) : null;
  }

  async findById(id: string): Promise<Community | null> {
    const record = await database.community.findUnique({
      where: { id },
      include: INCLUDE_SUB_GROUPS,
    });
    return record ? toEntity(record) : null;
  }

  async updateVisibility(communityId: string, isPrivate: boolean): Promise<void> {
    try {
      await database.community.update({
        where: { id: communityId },
        data: { isPrivate },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === RECORD_NOT_FOUND
      ) {
        throw new CommunityNotFoundError();
      }
      throw error;
    }
  }

  async listForUser(userId: string): Promise<Community[]> {
    const records = await database.community.findMany({
      where: { members: { some: { userId } } },
      include: INCLUDE_SUB_GROUPS,
      orderBy: { createdAt: "desc" },
    });
    return records.map(toEntity);
  }

  async search(term: string, userId: string, offset: number, limit: number): Promise<Community[]> {
    const matches = {
      OR: [
        { name: { contains: term, mode: "insensitive" as const } },
        { description: { contains: term, mode: "insensitive" as const } },
      ],
    };
    const notJoined = { ...matches, members: { none: { userId } } };
    const joined = { ...matches, members: { some: { userId } } };
    // Two ordered sets laid end to end: the page may straddle the boundary between them.
    // One snapshot for the count and both reads, so a join in between cannot shift the boundary.
    return database.$transaction(
      async (tx) => {
        const notJoinedCount = await tx.community.count({ where: notJoined });
        const first =
          offset < notJoinedCount
            ? await tx.community.findMany({
                where: notJoined,
                include: INCLUDE_SUB_GROUPS,
                orderBy: { name: "asc" },
                skip: offset,
                take: limit,
              })
            : [];
        const rest =
          first.length < limit
            ? await tx.community.findMany({
                where: joined,
                include: INCLUDE_SUB_GROUPS,
                orderBy: { name: "asc" },
                skip: Math.max(0, offset - notJoinedCount),
                take: limit - first.length,
              })
            : [];
        return [...first, ...rest].map(toEntity);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async listForUserWithRole(userId: string): Promise<CommunityWithRole[]> {
    const records = await database.communityMember.findMany({
      where: { userId },
      include: { community: { include: { subGroups: true } } },
      orderBy: { community: { createdAt: "desc" } },
    });
    return records.map((record) => ({
      community: toEntity(record.community),
      myRole: record.role,
    }));
  }

  async addMember(communityId: string, userId: string): Promise<void> {
    try {
      await database.$transaction(async (tx) => {
        await tx.communityMember.create({ data: { communityId, userId, role: "MEMBER" } });
        const general = await tx.subGroup.findFirst({
          where: { communityId, kind: "GENERAL" },
          select: { id: true },
        });
        if (general) await tx.subGroupMember.create({ data: { subGroupId: general.id, userId } });
      });
    } catch (error) {
      throw this.translatePersistenceError(error);
    }
  }

  async findMemberRole(communityId: string, userId: string): Promise<CommunityRole | null> {
    const membership = await database.communityMember.findUnique({
      where: { communityId_userId: { communityId, userId } },
      select: { role: true },
    });
    return membership?.role ?? null;
  }

  async listMemberIds(communityId: string): Promise<string[]> {
    const members = await database.communityMember.findMany({
      where: { communityId },
      select: { userId: true },
    });
    return members.map((member) => member.userId);
  }

  async listMembers(communityId: string): Promise<CommunityMemberDetails[]> {
    const records = await database.communityMember.findMany({
      where: { communityId },
      include: { user: { select: { email: true, pseudo: true } } },
      orderBy: { joinedAt: "asc" },
    });
    return records.map((record) => ({
      userId: record.userId,
      email: record.user.email,
      pseudo: record.user.pseudo,
      role: record.role,
      joinedAt: record.joinedAt,
    }));
  }

  async findMemberDetails(
    communityId: string,
    userId: string,
  ): Promise<CommunityMemberDetails | null> {
    const record = await database.communityMember.findUnique({
      where: { communityId_userId: { communityId, userId } },
      include: { user: { select: { email: true, pseudo: true } } },
    });
    if (!record) return null;
    return {
      userId: record.userId,
      email: record.user.email,
      pseudo: record.user.pseudo,
      role: record.role,
      joinedAt: record.joinedAt,
    };
  }

  async getMemberActivity(communityId: string, userId: string): Promise<MemberActivity> {
    const where = { authorId: userId, subGroup: { communityId } };
    const [messageCount, lastMessage] = await Promise.all([
      database.message.count({ where }),
      database.message.findFirst({
        where,
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
    ]);
    return { messageCount, lastMessageAt: lastMessage?.createdAt ?? null };
  }

  async countWarnings(communityId: string, userId: string): Promise<number> {
    return database.warning.count({ where: { communityId, userId } });
  }

  async warnMember(communityId: string, userId: string, issuedById: string): Promise<void> {
    // The warning and its notification are written in one transaction: a warned member is never
    // left without the notification, nor notified for a warning that was not recorded.
    await database.$transaction([
      database.warning.create({ data: { communityId, userId, issuedById } }),
      database.notification.create({
        data: { userId, type: "WARNING", communityId },
      }),
    ]);
  }

  async countModerators(communityId: string): Promise<number> {
    return database.communityMember.count({
      where: { communityId, role: "MODERATOR" },
    });
  }

  async changeRoleAndNotify(
    communityId: string,
    targetUserId: string,
    newRole: CommunityRole,
  ): Promise<void> {
    // The role update and its notification are written in one transaction: the member is never
    // left with a changed role but no notification, nor a notification for a change that failed.
    await database.$transaction([
      database.communityMember.update({
        where: { communityId_userId: { communityId, userId: targetUserId } },
        data: { role: newRole },
      }),
      database.notification.create({
        data: {
          userId: targetUserId,
          type: "ROLE_CHANGED",
          communityId,
          role: newRole,
        },
      }),
    ]);
  }

  async addSubGroup(communityId: string, subGroup: CreateSubGroupProps): Promise<Community> {
    try {
      // The general channel starts with every current member; thematic ones start empty.
      const record = await database.$transaction(async (tx) => {
        const members =
          subGroup.kind === "GENERAL"
            ? await tx.communityMember.findMany({
                where: { communityId },
                select: { userId: true },
              })
            : [];
        return tx.community.update({
          where: { id: communityId },
          data: {
            subGroups: {
              create: {
                ...subGroup,
                ...(members.length > 0 && { members: { create: members } }),
              },
            },
          },
          include: INCLUDE_SUB_GROUPS,
        });
      });
      return toEntity(record);
    } catch (error) {
      // The general channel's name is reserved, so a `(communityId, name)` collision on it means
      // another request created it first.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_CONSTRAINT_VIOLATION &&
        subGroup.kind === "GENERAL"
      ) {
        throw new GeneralChannelAlreadyExistsError();
      }
      throw this.translatePersistenceError(error);
    }
  }

  async addSubGroupMember(subGroupId: string, userId: string): Promise<void> {
    try {
      await database.subGroupMember.create({ data: { subGroupId, userId } });
    } catch (error) {
      throw this.translatePersistenceError(error);
    }
  }

  async isSubGroupMember(subGroupId: string, userId: string): Promise<boolean> {
    const row = await database.subGroupMember.findUnique({
      where: { subGroupId_userId: { subGroupId, userId } },
      select: { userId: true },
    });
    return row !== null;
  }

  async listJoinedSubGroupIds(communityId: string, userId: string): Promise<string[]> {
    const rows = await database.subGroupMember.findMany({
      where: { userId, subGroup: { communityId } },
      select: { subGroupId: true },
    });
    return rows.map((row) => row.subGroupId);
  }

  async listJoinedSubGroupIdsForUser(userId: string): Promise<string[]> {
    const rows = await database.subGroupMember.findMany({
      where: { userId },
      select: { subGroupId: true },
    });
    return rows.map((row) => row.subGroupId);
  }

  async countMembers(communityIds: string[]): Promise<Map<string, number>> {
    const groups = await database.communityMember.groupBy({
      by: ["communityId"],
      where: { communityId: { in: communityIds } },
      _count: { _all: true },
    });
    return new Map(groups.map((group) => [group.communityId, group._count._all]));
  }

  async removeMember(communityId: string, userId: string): Promise<void> {
    try {
      await database.$transaction(async (tx) => {
        await tx.subGroupMember.deleteMany({
          where: { userId, subGroup: { communityId } },
        });
        await tx.communityMember.delete({
          where: { communityId_userId: { communityId, userId } },
        });
      });
    } catch (error) {
      // The membership was already removed (e.g. the user left twice at the same time).
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === RECORD_NOT_FOUND
      ) {
        throw new NotCommunityMemberError();
      }
      throw error;
    }
  }

  async excludeMemberAndNotify(communityId: string, targetUserId: string): Promise<void> {
    // Removal (community + sub-group memberships) and the notification are written in one
    // transaction, so an excluded member is always notified and never half-removed.
    try {
      await database.$transaction(async (tx) => {
        await tx.subGroupMember.deleteMany({
          where: { userId: targetUserId, subGroup: { communityId } },
        });
        await tx.communityMember.delete({
          where: { communityId_userId: { communityId, userId: targetUserId } },
        });
        await tx.notification.create({
          data: { userId: targetUserId, type: "EXCLUDED", communityId },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === RECORD_NOT_FOUND
      ) {
        throw new MemberNotFoundError();
      }
      throw error;
    }
  }

  /**
   * Translates a unique-constraint violation into the matching domain error, closing the race
   * window left open by the pre-checks in the use cases: the database constraint is the source
   * of truth, so the loser of the race gets a meaningful 409.
   */
  private translatePersistenceError(error: unknown): unknown {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return error;

    // The community was deleted between the existence check and the membership insert.
    if (error.code === FOREIGN_KEY_VIOLATION) return new CommunityNotFoundError();

    if (error.code === UNIQUE_CONSTRAINT_VIOLATION) {
      if (this.isCommunityNameViolation(error)) return new CommunityNameAlreadyTakenError();
      if (this.isSubGroupMembershipViolation(error)) return new AlreadySubGroupMemberError();
      if (this.isMembershipViolation(error)) return new AlreadyMemberError();
    }
    return error;
  }

  /**
   * The composite primary key of `CommunityMember` collides when the user is already a member.
   * Depending on the driver, `target` is either the constraint name (`CommunityMember_pkey`) or
   * the list of columns, so match on the model for the latter: `SubGroup (communityId, name)`
   * also involves `communityId`.
   */
  private isMembershipViolation(error: Prisma.PrismaClientKnownRequestError): boolean {
    const target = error.meta?.target;
    if (typeof target === "string") return target.startsWith("CommunityMember");
    return error.meta?.modelName === "CommunityMember";
  }

  /** Primary key of `SubGroupMember`, matched by constraint name or by model (column targets). */
  private isSubGroupMembershipViolation(error: Prisma.PrismaClientKnownRequestError): boolean {
    const target = error.meta?.target;
    if (typeof target === "string") return target.startsWith("SubGroupMember");
    return error.meta?.modelName === "SubGroupMember";
  }

  /**
   * The `SubGroup (communityId, name)` constraint also involves a `name` column, so only match
   * the community's own constraint (by name, or by model + field for driver adapters that
   * report the target as columns).
   */
  private isCommunityNameViolation(error: Prisma.PrismaClientKnownRequestError): boolean {
    const target = error.meta?.target;
    if (target === COMMUNITY_NAME_CONSTRAINT) return true;
    if (Array.isArray(target)) {
      return error.meta?.modelName === "Community" && target.length === 1 && target[0] === "name";
    }
    return false;
  }
}
