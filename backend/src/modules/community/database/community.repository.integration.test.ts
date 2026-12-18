import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Point the repository at the throwaway PostgreSQL started by `postgres.global-setup.ts`.
vi.mock("../../../lib/database", async () => {
  const { inject } = await import("vitest");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("../../../generated/prisma/client");
  const adapter = new PrismaPg({ connectionString: inject("databaseUrl") });
  return { database: new PrismaClient({ adapter }) };
});

import { database } from "../../../lib/database";
import { CommunityRepository } from "./community.repository";

const USER = "page-user";
// The search term matches only this file's communities, whatever other files left behind.
const TERM = "pagetest";
const NOT_JOINED = ["pagetest-a", "pagetest-c", "pagetest-e"];
const JOINED = ["pagetest-b", "pagetest-d"];
const repository = new CommunityRepository();

describe("CommunityRepository.search pagination (PostgreSQL)", () => {
  const cleanUp = async () => {
    await database.user.deleteMany({ where: { id: USER } });
    await database.community.deleteMany({ where: { id: { in: [...NOT_JOINED, ...JOINED] } } });
  };

  beforeAll(async () => {
    await cleanUp();
    await database.user.create({ data: { id: USER, email: `${USER}@test.local`, pseudo: USER } });
    for (const id of [...NOT_JOINED, ...JOINED]) {
      await database.community.create({
        data: {
          id,
          name: id,
          description: "Pagination",
          members: JOINED.includes(id) ? { create: { userId: USER, role: "MEMBER" } } : undefined,
        },
      });
    }
  });

  afterAll(cleanUp);

  it("lists not-joined communities first, then joined ones, across pages without gaps or repeats", async () => {
    const page = async (index: number) =>
      (await repository.search(TERM, USER, index * 2, 2)).map((community) => community.id);

    // Page 1 straddles the boundary: the last not-joined community, then the first joined one.
    expect(await page(0)).toEqual(["pagetest-a", "pagetest-c"]);
    expect(await page(1)).toEqual(["pagetest-e", "pagetest-b"]);
    expect(await page(2)).toEqual(["pagetest-d"]);
    expect(await page(3)).toEqual([]);
  });
});
