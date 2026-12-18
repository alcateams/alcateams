import { describe, expect, it } from "vitest";
import { type AttachmentCategory, attachmentCategory } from "./attachment-category";

describe("attachmentCategory", () => {
  it.each<[string, AttachmentCategory]>([
    ["image/png", "image"],
    ["image/svg+xml", "image"],
    ["IMAGE/PNG", "image"],
    ["application/pdf", "pdf"],
    ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "document"],
    ["application/msword", "document"],
    ["application/vnd.oasis.opendocument.text", "document"],
    ["text/plain; charset=utf-8", "document"],
    ["application/vnd.ms-excel", "spreadsheet"],
    ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "spreadsheet"],
    ["text/csv", "spreadsheet"],
    ["application/zip", "other"],
    ["application/octet-stream", "other"],
  ])("maps %s to %s", (mimeType, expected) => {
    expect(attachmentCategory(mimeType)).toBe(expected);
  });
});
