import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const mocks = {
    community: { create: vi.fn(), update: vi.fn() },
    communityMember: { create: vi.fn(), delete: vi.fn(), findMany: vi.fn() },
    subGroup: { findFirst: vi.fn() },
    subGroupMember: {
      create: vi.fn(),
      deleteMany: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  };
  mocks.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(mocks));
  return mocks;
});
const create = db.community.create;
vi.mock("../../../lib/database", () => ({ database: db }));

import { Prisma } from "../../../generated/prisma/client";
import { Community } from "../domain/community.entity";
import {
  AlreadySubGroupMemberError,
  CommunityNameAlreadyTakenError,
} from "../domain/community.errors";
import { CommunityRepository } from "./community.repository";

const community = Community.create({
  name: "Chess club",
  description: "desc",
  subGroups: [{ name: "Openings", theme: "Theory", kind: "THEMATIC", rainbowBubbleId: "b1" }],
});

const p2002 = (meta: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError("unique", {
    code: "P2002",
    clientVersion: "test",
    meta,
  });

const saveFailingWith = async (error: unknown) => {
  create.mockImplementation(() => Promise.reject(error));
  return new CommunityRepository().save(community, "u1").then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
};

describe("CommunityRepository.save", () => {
  beforeEach(() => {
    create.mockReset();
  });

  it("translates a Community name violation into CommunityNameAlreadyTakenError", async () => {
    const thrown = await saveFailingWith(p2002({ target: "Community_name_key" }));
    expect(thrown).toBeInstanceOf(CommunityNameAlreadyTakenError);
  });

  it("translates a column-based Community target too", async () => {
    const thrown = await saveFailingWith(p2002({ modelName: "Community", target: ["name"] }));
    expect(thrown).toBeInstanceOf(CommunityNameAlreadyTakenError);
  });

  it("does not report a duplicate sub-group name as a community name conflict", async () => {
    const error = p2002({ modelName: "SubGroup", target: ["communityId", "name"] });
    expect(await saveFailingWith(error)).toBe(error);
  });
});

describe("CommunityRepository sub-group membership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.community.update.mockResolvedValue({ subGroups: [] });
  });

  it("save enrolls the creator in every created sub-group", async () => {
    create.mockResolvedValue({ subGroups: [] });
    await new CommunityRepository().save(community, "u1");
    const data = create.mock.lastCall?.[0].data;
    for (const subGroup of data.subGroups.create) {
      expect(subGroup.members).toEqual({ create: { userId: "u1" } });
    }
  });

  it("save persists the community and sub-group themes", async () => {
    create.mockResolvedValue({ subGroups: [] });
    const themed = Community.create({
      name: "Chess club",
      description: "desc",
      themeId: "jeux",
      subGroups: [
        {
          name: "Openings",
          theme: "Theory",
          kind: "THEMATIC",
          rainbowBubbleId: "b1",
          themeId: "jeux",
        },
      ],
    });

    await new CommunityRepository().save(themed, "u1");

    const data = create.mock.lastCall?.[0].data;
    expect(data.themeId).toBe("jeux");
    expect(data.subGroups.create[0].themeId).toBe("jeux");
  });

  it("addMember creates the community and general memberships in one transaction", async () => {
    db.subGroup.findFirst.mockResolvedValue({ id: "general" });
    await new CommunityRepository().addMember("c1", "u1");
    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(db.communityMember.create).toHaveBeenCalledWith({
      data: { communityId: "c1", userId: "u1", role: "MEMBER" },
    });
    expect(db.subGroupMember.create).toHaveBeenCalledWith({
      data: { subGroupId: "general", userId: "u1" },
    });
  });

  it("addMember skips the sub-group row when there is no general channel", async () => {
    db.subGroup.findFirst.mockResolvedValue(null);
    await new CommunityRepository().addMember("c1", "u1");
    expect(db.subGroupMember.create).not.toHaveBeenCalled();
  });

  it("addSubGroup GENERAL enrolls the current members", async () => {
    db.communityMember.findMany.mockResolvedValue([{ userId: "a" }, { userId: "b" }]);
    await new CommunityRepository().addSubGroup("c1", {
      name: "Général",
      theme: "x",
      kind: "GENERAL",
      rainbowBubbleId: "b",
    });
    expect(db.community.update.mock.lastCall?.[0].data.subGroups.create.members).toEqual({
      create: [{ userId: "a" }, { userId: "b" }],
    });
  });

  it("addSubGroup THEMATIC enrolls nobody", async () => {
    await new CommunityRepository().addSubGroup("c1", {
      name: "T",
      theme: "x",
      kind: "THEMATIC",
      rainbowBubbleId: "b",
    });
    expect(db.community.update.mock.lastCall?.[0].data.subGroups.create.members).toBeUndefined();
  });

  it("addSubGroupMember translates a primary key violation", async () => {
    db.subGroupMember.create.mockRejectedValue(
      p2002({ target: "SubGroupMember_pkey", modelName: "SubGroupMember" }),
    );
    await expect(new CommunityRepository().addSubGroupMember("s1", "u1")).rejects.toBeInstanceOf(
      AlreadySubGroupMemberError,
    );
  });

  it("isSubGroupMember reflects the row presence", async () => {
    db.subGroupMember.findUnique.mockResolvedValueOnce({ userId: "u1" });
    db.subGroupMember.findUnique.mockResolvedValueOnce(null);
    const repository = new CommunityRepository();
    expect(await repository.isSubGroupMember("s1", "u1")).toBe(true);
    expect(await repository.isSubGroupMember("s1", "u2")).toBe(false);
  });

  it("listJoinedSubGroupIdsForUser spans every community", async () => {
    db.subGroupMember.findMany.mockResolvedValue([{ subGroupId: "s1" }, { subGroupId: "s2" }]);
    expect(await new CommunityRepository().listJoinedSubGroupIdsForUser("u1")).toEqual([
      "s1",
      "s2",
    ]);
    expect(db.subGroupMember.findMany).toHaveBeenCalledWith({
      where: { userId: "u1" },
      select: { subGroupId: true },
    });
  });

  it("listJoinedSubGroupIds is scoped to the community", async () => {
    db.subGroupMember.findMany.mockResolvedValue([{ subGroupId: "s1" }]);
    expect(await new CommunityRepository().listJoinedSubGroupIds("c1", "u1")).toEqual(["s1"]);
    expect(db.subGroupMember.findMany).toHaveBeenCalledWith({
      where: { userId: "u1", subGroup: { communityId: "c1" } },
      select: { subGroupId: true },
    });
  });

  it("removeMember clears subgroup memberships in the same transaction", async () => {
    await new CommunityRepository().removeMember("c1", "u1");
    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(db.subGroupMember.deleteMany).toHaveBeenCalledWith({
      where: { userId: "u1", subGroup: { communityId: "c1" } },
    });
    expect(db.communityMember.delete).toHaveBeenCalledWith({
      where: { communityId_userId: { communityId: "c1", userId: "u1" } },
    });
  });
});
