import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommunityNotFoundError } from "../../domain/community.errors";
import {
  makeCommunity,
  makeCommunityRepository,
  makeMessageRepository,
} from "../../testing/test-doubles";
import { GetCommunityActivityUseCase } from "./get-community-activity.use-case";

const NOW = new Date("2026-12-18T12:00:00Z");

const setup = () => {
  const communities = makeCommunityRepository();
  communities.findById.mockResolvedValue(makeCommunity({ id: "photo", name: "Photo" }));
  const messages = makeMessageRepository();
  return {
    communities,
    messages,
    useCase: new GetCommunityActivityUseCase(communities, messages),
  };
};

describe("GetCommunityActivityUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns one bar per day over 30 days, at zero on days without messages", async () => {
    // Arrange
    const { messages, useCase } = setup();
    messages.countByPeriod.mockResolvedValue(
      new Map([
        ["2026-11-19", 4],
        ["2026-12-18", 7],
      ]),
    );

    // Act
    const history = await useCase.execute({ communityId: "photo", period: "30d" });

    // Assert
    expect(history.granularity).toBe("day");
    expect(history.points).toHaveLength(30);
    expect(history.points[0]).toEqual({ date: "2026-11-19", count: 4 });
    expect(history.points[1]).toEqual({ date: "2026-11-20", count: 0 });
    expect(history.points.at(-1)).toEqual({ date: "2026-12-18", count: 7 });
    expect(history.total).toBe(11);
  });

  it("returns one bar per month over 12 months", async () => {
    // Arrange
    const { messages, useCase } = setup();
    messages.countByPeriod.mockResolvedValue(new Map([["2026-06", 30]]));

    // Act
    const history = await useCase.execute({ communityId: "photo", period: "12m" });

    // Assert
    expect(history.granularity).toBe("month");
    expect(history.points.map((point) => point.date)).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(history.points[5]).toEqual({ date: "2026-06", count: 30 });
    expect(history.total).toBe(30);
  });

  it("counts from the first day of the first month, on the Paris calendar", async () => {
    // Arrange
    const { messages, useCase } = setup();

    // Act
    await useCase.execute({ communityId: "photo", period: "3m" });

    // Assert
    expect(messages.countByPeriod).toHaveBeenCalledWith("photo", {
      granularity: "month",
      from: "2026-10-01",
      timeZone: "Europe/Paris",
    });
  });

  it("returns only zeros for a community without messages", async () => {
    // Arrange
    const { useCase } = setup();

    // Act
    const history = await useCase.execute({ communityId: "photo", period: "3m" });

    // Assert
    expect(history.points).toEqual([
      { date: "2026-10", count: 0 },
      { date: "2026-11", count: 0 },
      { date: "2026-12", count: 0 },
    ]);
    expect(history.total).toBe(0);
  });

  it("rejects an unknown community without counting anything", async () => {
    // Arrange
    const { communities, messages, useCase } = setup();
    communities.findById.mockResolvedValue(null);

    // Act
    const result = useCase.execute({ communityId: "inconnue", period: "30d" });

    // Assert
    await expect(result).rejects.toBeInstanceOf(CommunityNotFoundError);
    expect(messages.countByPeriod).not.toHaveBeenCalled();
  });
});
