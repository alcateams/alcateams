import { describe, expect, it } from "vitest";
import { searchFilesDto } from "./search-files.request.dto";

describe("searchFilesDto", () => {
  it("defaults a missing query to an empty string", () => {
    expect(searchFilesDto.parse({})).toEqual({ q: "", sort: "relevance", limit: 20, offset: 0 });
  });

  it("accepts a known file type and rejects others", () => {
    expect(searchFilesDto.parse({ type: "pdf" }).type).toBe("pdf");
    expect(searchFilesDto.safeParse({ type: "video" }).success).toBe(false);
  });

  it("requires a community to search a channel", () => {
    expect(searchFilesDto.safeParse({ subGroupId: "s" }).success).toBe(false);
    expect(searchFilesDto.safeParse({ subGroupId: "s", communityId: "c" }).success).toBe(true);
  });

  it("rejects a query over 200 characters", () => {
    expect(searchFilesDto.safeParse({ q: "a".repeat(201) }).success).toBe(false);
  });
});
