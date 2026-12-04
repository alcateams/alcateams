import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// Point the repository at the throwaway PostgreSQL started by `postgres.global-setup.ts`.
vi.mock("../../../lib/database", async () => {
  const { inject } = await import("vitest");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("../../../generated/prisma/client");
  const adapter = new PrismaPg({ connectionString: inject("databaseUrl") });
  return { database: new PrismaClient({ adapter }) };
});

import { database } from "../../../lib/database";
import {
  JoinRequestAlreadyPendingError,
  JoinRequestNotFoundError,
} from "../domain/community.errors";
import { JoinRequestRepository } from "./join-request.repository";

const COMMUNITY = "private-club";
const USERS = ["jr-mod", "jr-comod", "jr-member", "jr-alice"];
const repository = new JoinRequestRepository();

const notificationsOf = (userId: string) =>
  database.notification.findMany({ where: { userId }, select: { type: true } });

describe("JoinRequestRepository (PostgreSQL)", () => {
  // The integration files share one database and run in parallel: only touch this file's rows.
  // Deleting the users and the community cascades to memberships, requests and notifications.
  const cleanUp = async () => {
    await database.user.deleteMany({ where: { id: { in: USERS } } });
    await database.community.deleteMany({ where: { id: COMMUNITY } });
  };

  beforeEach(async () => {
    await cleanUp();
    await database.user.createMany({
      data: USERS.map((id) => ({
        id,
        email: `${id}@test.local`,
        pseudo: id,
      })),
    });
    await database.community.create({
      data: {
        id: COMMUNITY,
        name: COMMUNITY,
        description: "Privée",
        isPrivate: true,
        members: {
          create: [
            { userId: "jr-mod", role: "MODERATOR" },
            { userId: "jr-comod", role: "COMODERATOR" },
            { userId: "jr-member", role: "MEMBER" },
          ],
        },
      },
    });
  });

  afterAll(async () => {
    await cleanUp();
    await database.$disconnect();
  });

  it("opens a request and notifies the moderators and co-moderators only", async () => {
    await repository.createAndNotifyModerators(COMMUNITY, "jr-alice");

    expect(await repository.listPending(COMMUNITY)).toEqual([
      expect.objectContaining({
        userId: "jr-alice",
        pseudo: "jr-alice",
        email: "jr-alice@test.local",
      }),
    ]);
    expect(await notificationsOf("jr-mod")).toEqual([{ type: "JOIN_REQUEST_RECEIVED" }]);
    expect(await notificationsOf("jr-comod")).toEqual([{ type: "JOIN_REQUEST_RECEIVED" }]);
    expect(await notificationsOf("jr-member")).toEqual([]);
  });

  it("refuses a second request while the first one is pending, without notifying again", async () => {
    await repository.createAndNotifyModerators(COMMUNITY, "jr-alice");

    await expect(repository.createAndNotifyModerators(COMMUNITY, "jr-alice")).rejects.toThrow(
      JoinRequestAlreadyPendingError,
    );
    expect(await notificationsOf("jr-mod")).toHaveLength(1);
  });

  it("accepts a request: adds the member and notifies the requester", async () => {
    await repository.createAndNotifyModerators(COMMUNITY, "jr-alice");

    await repository.decideAndNotify(COMMUNITY, "jr-alice", "ACCEPTED");

    const membership = await database.communityMember.findUnique({
      where: { communityId_userId: { communityId: COMMUNITY, userId: "jr-alice" } },
    });
    expect(membership?.role).toBe("MEMBER");
    expect(await repository.listPending(COMMUNITY)).toEqual([]);
    expect(await notificationsOf("jr-alice")).toEqual([{ type: "JOIN_REQUEST_ACCEPTED" }]);
  });

  it("rejects a request: no membership, the requester is notified", async () => {
    await repository.createAndNotifyModerators(COMMUNITY, "jr-alice");

    await repository.decideAndNotify(COMMUNITY, "jr-alice", "REJECTED");

    expect(await database.communityMember.count({ where: { userId: "jr-alice" } })).toBe(0);
    expect(await notificationsOf("jr-alice")).toEqual([{ type: "JOIN_REQUEST_REJECTED" }]);
  });

  it("cannot decide twice on the same request", async () => {
    await repository.createAndNotifyModerators(COMMUNITY, "jr-alice");
    await repository.decideAndNotify(COMMUNITY, "jr-alice", "REJECTED");

    await expect(repository.decideAndNotify(COMMUNITY, "jr-alice", "ACCEPTED")).rejects.toThrow(
      JoinRequestNotFoundError,
    );
    expect(await database.communityMember.count({ where: { userId: "jr-alice" } })).toBe(0);
  });

  it("lets a rejected user ask again", async () => {
    await repository.createAndNotifyModerators(COMMUNITY, "jr-alice");
    await repository.decideAndNotify(COMMUNITY, "jr-alice", "REJECTED");

    await repository.createAndNotifyModerators(COMMUNITY, "jr-alice");

    expect(await repository.findPendingCommunityIds("jr-alice", [COMMUNITY])).toEqual(
      new Set([COMMUNITY]),
    );
    expect(await repository.countPending([COMMUNITY])).toEqual(new Map([[COMMUNITY, 1]]));
  });
});
