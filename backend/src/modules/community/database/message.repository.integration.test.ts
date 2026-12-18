import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Point the repositories at the throwaway PostgreSQL started by `postgres.global-setup.ts`.
vi.mock("../../../lib/database", async () => {
  const { inject } = await import("vitest");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("../../../generated/prisma/client");
  const adapter = new PrismaPg({ connectionString: inject("databaseUrl") });
  return { database: new PrismaClient({ adapter }) };
});

import { database } from "../../../lib/database";
import { MessageRepository } from "./message.repository";

const DAY_MS = 24 * 60 * 60 * 1000;
const now = Date.now();
const daysAgo = (days: number) => new Date(now - days * DAY_MS);
const SINCE = daysAgo(30);

/** Creates a community with one channel per given name; returns the channel ids by name. */
async function createCommunity(id: string, channels: string[]) {
  await database.community.create({
    data: {
      id,
      name: id,
      description: `${id} description`,
      subGroups: {
        create: channels.map((name) => ({
          id: `${id}-${name}`,
          name,
          theme: name,
          rainbowBubbleId: `bubble-${id}-${name}`,
        })),
      },
    },
  });
}

async function post(subGroupId: string, authorId: string, createdAt: Date) {
  await database.message.create({
    data: { subGroupId, authorId, text: "Bonjour", createdAt },
  });
}

afterAll(async () => {
  // Children first, as in Prisma's integration testing guide.
  await database.$transaction([
    database.messageTag.deleteMany(),
    database.message.deleteMany(),
    database.subGroup.deleteMany(),
    database.communityMember.deleteMany(),
    database.community.deleteMany(),
    database.user.deleteMany(),
  ]);
  await database.$disconnect();
});

describe("MessageRepository pins and tags (PostgreSQL)", () => {
  const repository = new MessageRepository();
  const tagsOf = async (messageId: string) =>
    (await repository.findById(messageId))?.tags.map((tag) => `${tag.name}:${tag.source}`);

  beforeAll(async () => {
    await database.user.create({ data: { id: "dora", email: "dora@test.local", pseudo: "dora" } });
    await createCommunity("kb", ["general", "regles"]);
    await createCommunity("kb-autre", ["general"]);
    await database.message.createMany({
      data: [
        { id: "kb-1", subGroupId: "kb-general", authorId: "dora", text: "Un" },
        { id: "kb-2", subGroupId: "kb-regles", authorId: "dora", text: "Deux" },
        { id: "kb-3", subGroupId: "kb-general", authorId: "dora", text: "Trois" },
        { id: "kb-x", subGroupId: "kb-autre-general", authorId: "dora", text: "Ailleurs" },
      ],
    });
  });

  it("lists the community's pinned messages only, most recently pinned first", async () => {
    await repository.setPinned("kb-2", true);
    await repository.setPinned("kb-1", true);
    await repository.setPinned("kb-x", true);

    const pinned = await repository.listPinned("kb");

    expect(pinned.map((message) => message.id)).toEqual(["kb-1", "kb-2"]);
    expect(pinned[0]?.pinnedAt).toBeInstanceOf(Date);
  });

  it("keeps the original pin date when pinning again, and clears it when unpinning", async () => {
    await repository.setPinned("kb-3", true);
    const first = (await repository.findById("kb-3"))?.pinnedAt;

    await repository.setPinned("kb-3", true);
    expect((await repository.findById("kb-3"))?.pinnedAt).toEqual(first);

    await repository.setPinned("kb-3", false);
    expect((await repository.findById("kb-3"))?.pinnedAt).toBeNull();
  });

  it("lets a model's tags coexist with a member's without overriding them", async () => {
    await repository.replaceTags("kb-1", ["finale", "ouverture"], "USER");
    await repository.replaceTags("kb-1", ["ouverture", "tactique"], "AI");

    expect(await tagsOf("kb-1")).toEqual(["finale:USER", "ouverture:USER", "tactique:AI"]);

    // The model's next pass replaces only its own tags.
    await repository.replaceTags("kb-1", ["strategie"], "AI");
    expect(await tagsOf("kb-1")).toEqual(["finale:USER", "ouverture:USER", "strategie:AI"]);
  });

  it("makes a member's list authoritative: model tags kept are taken over, others dropped", async () => {
    await repository.replaceTags("kb-2", ["regles"], "USER");
    await repository.replaceTags("kb-2", ["arbitrage", "pendule"], "AI");

    await repository.replaceTags("kb-2", ["pendule"], "USER");

    expect(await tagsOf("kb-2")).toEqual(["pendule:USER"]);
  });

  it("pins and retags in one transaction: invalid tags leave the message unpinned", async () => {
    await expect(
      repository.setPinned("kb-3", true, ["a", "b", "c", "d", "e", "f"]),
    ).rejects.toThrow(RangeError);
    expect((await repository.findById("kb-3"))?.pinnedAt).toBeNull();

    await repository.setPinned("kb-3", true, ["#Règles"]);
    const message = await repository.findById("kb-3");
    expect(message?.pinnedAt).toBeInstanceOf(Date);
    expect(await tagsOf("kb-3")).toEqual(["règles:USER"]);
  });

  it("enforces the tag limits on a model's tags too", async () => {
    await expect(repository.replaceTags("kb-3", ["x".repeat(31)], "AI")).rejects.toThrow(
      RangeError,
    );
  });

  it("ignores unpinning a message deleted meanwhile", async () => {
    await expect(repository.setPinned("deleted", false)).resolves.toBeUndefined();
  });
});

describe("MessageRepository.getActivity (PostgreSQL)", () => {
  beforeAll(async () => {
    await database.user.createMany({
      data: [
        { id: "alice", email: "alice@test.local", pseudo: "alice" },
        { id: "bob", email: "bob@test.local", pseudo: "bob" },
        { id: "carol", email: "carol@test.local", pseudo: "carol" },
      ],
    });
    await createCommunity("photo", ["general", "portraits"]);
    await createCommunity("ancienne", ["general"]);
    await createCommunity("vide", ["general"]);
    await createCommunity("autre", ["general"]);
    await createCommunity("limite", ["general"]);
    await createCommunity("quittee", ["general"]);
    // Carol is no member of "photo" nor "quittee": she posted there, then left.
    await database.communityMember.createMany({
      data: [
        { communityId: "photo", userId: "alice" },
        { communityId: "photo", userId: "bob" },
        { communityId: "ancienne", userId: "bob" },
        { communityId: "autre", userId: "alice" },
        { communityId: "limite", userId: "alice" },
        { communityId: "limite", userId: "bob" },
      ],
    });

    // Alice posts in both channels of "photo": she must still count as one author.
    await post("photo-general", "alice", daysAgo(2));
    await post("photo-portraits", "alice", daysAgo(5));
    await post("photo-general", "bob", daysAgo(1));
    await post("photo-general", "carol", daysAgo(3));
    // Outside the 30-day window: not counted, but older than the last message anyway.
    await post("photo-portraits", "alice", daysAgo(40));

    // Only an old message: no recent activity, but a last message date.
    await post("ancienne-general", "bob", daysAgo(40));

    // Active, but not among the communities requested by `getActivity` below.
    await post("autre-general", "alice", daysAgo(1));

    // Only a former member posted recently.
    await post("quittee-general", "carol", daysAgo(1));

    // On each side of the window start (timestamps are stored to the millisecond).
    await post("limite-general", "alice", SINCE);
    await post("limite-general", "bob", new Date(SINCE.getTime() - 1));
  });

  const getActivity = () =>
    new MessageRepository().getActivity(["photo", "ancienne", "vide"], SINCE);

  it("counts the messages of the last 30 days across all channels, former members' included", async () => {
    const photo = (await getActivity()).get("photo");

    // Alice ×2, Bob and Carol; Alice's 40-day-old message is out of the window.
    expect(photo?.messageCount).toBe(4);
  });

  it("counts an author posting in several channels only once", async () => {
    const photo = (await getActivity()).get("photo");

    // Alice and Bob: Alice once despite her two channels, Carol left the community.
    expect(photo?.activeMemberCount).toBe(2);
  });

  it("does not count an author who left the community as an active member", async () => {
    const activity = await new MessageRepository().getActivity(["quittee"], SINCE);

    // Her message is still activity, but she is no member: active members never exceed members.
    expect(activity.get("quittee")).toEqual({
      messageCount: 1,
      activeMemberCount: 0,
      lastMessageAt: daysAgo(1),
    });
  });

  it("counts an author active in two communities in each of them", async () => {
    const activity = await new MessageRepository().getActivity(["photo", "autre"], SINCE);

    expect(activity.get("photo")?.activeMemberCount).toBe(2);
    expect(activity.get("autre")?.activeMemberCount).toBe(1);
  });

  it("returns the most recent message date as a Date", async () => {
    const photo = (await getActivity()).get("photo");

    expect(photo?.lastMessageAt).toEqual(daysAgo(1));
  });

  it("keeps the last message date of a community silent for more than 30 days", async () => {
    const ancienne = (await getActivity()).get("ancienne");

    expect(ancienne).toEqual({ messageCount: 0, activeMemberCount: 0, lastMessageAt: daysAgo(40) });
  });

  it("leaves out a community without messages and the communities not requested", async () => {
    const activity = await getActivity();

    expect([...activity.keys()].sort()).toEqual(["ancienne", "photo"]);
  });

  it("counts a message posted exactly at the window start, not one a millisecond earlier", async () => {
    const activity = await new MessageRepository().getActivity(["limite"], SINCE);

    // Only Alice's message is in the window; Bob's is just outside, for messages and authors alike.
    expect(activity.get("limite")).toEqual({
      messageCount: 1,
      activeMemberCount: 1,
      lastMessageAt: SINCE,
    });
  });

  it("returns plain numbers, not Postgres bigints", async () => {
    const photo = (await getActivity()).get("photo");

    expect(typeof photo?.messageCount).toBe("number");
    expect(typeof photo?.activeMemberCount).toBe("number");
  });
});

describe("MessageRepository.countByPeriod (PostgreSQL)", () => {
  const PARIS = "Europe/Paris";
  const repository = new MessageRepository();

  beforeAll(async () => {
    await database.user.create({ data: { id: "eve", email: "eve@test.local", pseudo: "eve" } });
    await createCommunity("histo", ["general", "photos"]);
    await createCommunity("histo-autre", ["general"]);
    await createCommunity("histo-vide", ["general"]);

    // Summer (UTC+2): 21:59:59.999Z is still May 31 in Paris, 22:00Z is already June 1.
    await post("histo-general", "eve", new Date("2026-05-31T21:59:59.999Z"));
    await post("histo-general", "eve", new Date("2026-05-31T22:00:00Z"));
    await post("histo-general", "eve", new Date("2026-06-30T22:30:00Z")); // July 1, 00:30
    await post("histo-general", "eve", new Date("2026-07-14T22:30:00Z")); // July 15, 00:30
    // Winter (UTC+1): 22:59:59.999Z is still the same day in Paris, 23:00Z is the next one.
    await post("histo-general", "eve", new Date("2026-11-29T22:59:59.999Z")); // Nov 29
    await post("histo-general", "eve", new Date("2026-11-29T23:00:00Z")); // Nov 30, 00:00
    await post("histo-general", "eve", new Date("2026-11-30T22:59:59.999Z")); // Nov 30, 23:59
    await post("histo-general", "eve", new Date("2026-11-30T23:00:00Z")); // Dec 1, 00:00
    // Same day in both channels: counted together.
    await post("histo-general", "eve", new Date("2026-12-05T10:00:00Z"));
    await post("histo-photos", "eve", new Date("2026-12-05T15:00:00Z"));

    // Another community's message, on a counted day: never mixed in.
    await post("histo-autre-general", "eve", new Date("2026-12-05T12:00:00Z"));
  });

  it("counts per Paris day from that day's midnight, across all channels", async () => {
    const counts = await repository.countByPeriod("histo", {
      granularity: "day",
      from: "2026-11-30",
      timeZone: PARIS,
    });

    // Nov 29 at 23:59:59 Paris time is before the start; Nov 30 at 23:00Z is Dec 1 in Paris.
    expect(counts).toEqual(
      new Map([
        ["2026-11-30", 2],
        ["2026-12-01", 1],
        ["2026-12-05", 2],
      ]),
    );
  });

  it("counts per Paris month, summer time included", async () => {
    const counts = await repository.countByPeriod("histo", {
      granularity: "month",
      from: "2026-06-01",
      timeZone: PARIS,
    });

    // May 31 at 23:59:59 Paris time is before the start; June 30 at 22:30Z is July in Paris.
    expect(counts).toEqual(
      new Map([
        ["2026-06", 1],
        ["2026-07", 2],
        ["2026-11", 3],
        ["2026-12", 3],
      ]),
    );
  });

  it("returns an empty map for a community without messages", async () => {
    const counts = await repository.countByPeriod("histo-vide", {
      granularity: "day",
      from: "2026-11-01",
      timeZone: PARIS,
    });

    expect(counts.size).toBe(0);
  });
});
