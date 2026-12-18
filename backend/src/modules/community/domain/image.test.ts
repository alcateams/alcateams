import { describe, expect, it } from "vitest";
import { attachmentMimeType, detectImageType, isDisplayableImage } from "./image";

const bytes = (...values: (number | string)[]) =>
  new Uint8Array(
    values.flatMap((value) =>
      typeof value === "string" ? [...value].map((char) => char.charCodeAt(0)) : [value],
    ),
  );

const PNG = bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a);
const PDF = bytes("%PDF-1.7");

describe("detectImageType", () => {
  it.each([
    ["JPEG", bytes(0xff, 0xd8, 0xff, 0xe0), "image/jpeg"],
    ["PNG", PNG, "image/png"],
    ["GIF", bytes("GIF89a"), "image/gif"],
    ["WebP", bytes("RIFF", 0, 0, 0, 0, "WEBP"), "image/webp"],
  ])("recognizes %s from its first bytes", (_name, data, mimeType) => {
    expect(detectImageType(data)).toBe(mimeType);
  });

  it.each([
    ["SVG, which can carry scripts", bytes("<svg xmlns='http://www.w3.org/2000/svg'/>")],
    ["a PDF", PDF],
    ["a RIFF file that is not WebP", bytes("RIFF", 0, 0, 0, 0, "WAVE")],
    ["an empty file", new Uint8Array()],
  ])("rejects %s", (_name, data) => {
    expect(detectImageType(data)).toBeNull();
  });
});

describe("attachmentMimeType", () => {
  it("uses the detected type of a real image, whatever was declared", () => {
    expect(attachmentMimeType("application/octet-stream", PNG)).toBe("image/png");
  });

  it("keeps the declared type of other files", () => {
    expect(attachmentMimeType("application/pdf", PDF)).toBe("application/pdf");
  });

  it("never lets a file pass for an image its content doesn't match", () => {
    expect(attachmentMimeType("image/png", PDF)).toBe("application/octet-stream");
    expect(isDisplayableImage(attachmentMimeType("image/svg+xml", bytes("<svg/>")))).toBe(false);
  });
});
