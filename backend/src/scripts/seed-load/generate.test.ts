import { describe, expect, it } from "vitest";
import { addTypo, makeMessage, stripAccents, weightedPicker, zipf } from "./generate";

/** Deterministic PRNG so the assertions don't depend on luck. */
function seeded(seed = 42) {
  return () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
}

describe("seed-load generators", () => {
  it("draws indexes in proportion to their weights", () => {
    const next = weightedPicker([1, 0, 3], seeded());
    const counts = [0, 0, 0];
    for (let i = 0; i < 40_000; i++) counts[next()]!++;
    expect(counts[1]).toBe(0);
    expect(counts[2]! / counts[0]!).toBeCloseTo(3, 0);
  });

  it("gives the first ranks of a Zipf law most of the weight", () => {
    const weights = zipf(1000);
    const top = weights.slice(0, 10).reduce((a, b) => a + b);
    expect(top / weights.reduce((a, b) => a + b)).toBeGreaterThan(0.35);
  });

  it("strips accents and ligatures", () => {
    expect(stripAccents("Végétarien, œuf, ça, Œuvre")).toBe("Vegetarien, oeuf, ca, Oeuvre");
  });

  it("changes a single word by one slip", () => {
    const rand = seeded(7);
    for (let i = 0; i < 200; i++) {
      const typo = addTypo("Le bivouac était génial", rand);
      expect(typo).not.toBe("Le bivouac était génial");
      expect(Math.abs(typo.length - 23)).toBeLessThanOrEqual(1);
    }
  });

  it("fills keywords and adds typos to about the requested share", () => {
    const family = { keywords: ["async/await"], messages: ["Je galère avec {k}."] };
    const rand = seeded(3);
    let typos = 0;
    for (let i = 0; i < 10_000; i++) {
      const message = makeMessage(family, { prefixes: ["Salut,"], suffixes: ["Merci !"] }, rand);
      if (message.typo) typos++;
      else expect(message.text).toContain("Je galère avec async/await.");
    }
    expect(typos / 10_000).toBeGreaterThan(0.04);
    expect(typos / 10_000).toBeLessThan(0.06);
  });
});
