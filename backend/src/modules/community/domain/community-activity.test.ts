import { describe, expect, it } from "vitest";
import { activityBuckets, firstDayOf, granularityOf } from "./community-activity";

describe("activityBuckets", () => {
  it("lists the last 30 days, oldest first, ending today", () => {
    // Arrange
    const now = new Date("2026-12-18T12:00:00Z");

    // Act
    const buckets = activityBuckets("30d", now);

    // Assert
    expect(buckets).toHaveLength(30);
    expect(buckets[0]).toBe("2026-11-19");
    expect(buckets.at(-1)).toBe("2026-12-18");
  });

  it("follows the Paris calendar: 23:30 UTC is already the next day in Paris", () => {
    // Arrange: 2026-12-18T23:30Z is 2026-12-19 00:30 in Paris (UTC+1 in winter).
    const now = new Date("2026-12-18T23:30:00Z");

    // Act
    const buckets = activityBuckets("30d", now);

    // Assert
    expect(buckets.at(-1)).toBe("2026-12-19");
  });

  it("lists the current month and the 2 before it for 3 months", () => {
    // Arrange
    const now = new Date("2026-12-18T12:00:00Z");

    // Act
    const buckets = activityBuckets("3m", now);

    // Assert
    expect(buckets).toEqual(["2026-10", "2026-11", "2026-12"]);
  });

  it("crosses into the previous year for 12 months", () => {
    // Arrange
    const now = new Date("2026-03-05T12:00:00Z");

    // Act
    const buckets = activityBuckets("12m", now);

    // Assert
    expect(buckets).toHaveLength(12);
    expect(buckets[0]).toBe("2025-04");
    expect(buckets.at(-1)).toBe("2026-03");
  });

  it("crosses the end of February for 30 days", () => {
    // Arrange
    const now = new Date("2026-03-10T12:00:00Z");

    // Act
    const buckets = activityBuckets("30d", now);

    // Assert: 2026 is not a leap year, so February has 28 days.
    expect(buckets[0]).toBe("2026-02-09");
    expect(buckets).toContain("2026-02-28");
    expect(buckets).not.toContain("2026-02-29");
  });
});

describe("firstDayOf", () => {
  it("is the first bar's day for a daily period", () => {
    // Arrange
    const buckets = activityBuckets("30d", new Date("2026-12-18T12:00:00Z"));

    // Act
    const firstDay = firstDayOf(buckets, granularityOf("30d"));

    // Assert
    expect(firstDay).toBe("2026-11-19");
  });

  it("is the first day of the first bar's month for a monthly period", () => {
    // Arrange
    const buckets = activityBuckets("3m", new Date("2026-12-18T12:00:00Z"));

    // Act
    const firstDay = firstDayOf(buckets, granularityOf("3m"));

    // Assert
    expect(firstDay).toBe("2026-10-01");
  });
});
