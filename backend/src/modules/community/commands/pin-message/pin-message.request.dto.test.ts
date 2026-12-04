import { describe, expect, it } from "vitest";
import { pinMessageDto } from "./pin-message.request.dto";

describe("pinMessageDto", () => {
  it("normalizes tags: trimmed, lowercased, without #, deduplicated and sorted", () => {
    expect(pinMessageDto.parse({ tags: [" #Ouverture", "finale", "ouverture", "  "] })).toEqual({
      tags: ["finale", "ouverture"],
    });
  });

  it("keeps the tags untouched when omitted", () => {
    expect(pinMessageDto.parse({})).toEqual({});
  });

  it("rejects more than 5 tags or a tag over 30 characters", () => {
    expect(pinMessageDto.safeParse({ tags: ["a", "b", "c", "d", "e", "f"] }).success).toBe(false);
    expect(pinMessageDto.safeParse({ tags: ["x".repeat(31)] }).success).toBe(false);
  });
});
