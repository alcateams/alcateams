import { describe, expect, it } from "vitest";
import { detectImageType, imageFileName } from "./image";

const bytes = (...values: (number | string)[]) =>
  new Uint8Array(
    values.flatMap((value) =>
      typeof value === "string" ? [...value].map((char) => char.charCodeAt(0)) : [value],
    ),
  );

describe("detectImageType", () => {
  it.each([
    ["JPEG", bytes(0xff, 0xd8, 0xff, 0xe0), "image/jpeg"],
    ["PNG", bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a), "image/png"],
    ["GIF", bytes("GIF89a"), "image/gif"],
    ["WebP", bytes("RIFF", 0, 0, 0, 0, "WEBP"), "image/webp"],
  ])("recognizes %s from its first bytes", (_name, data, mimeType) => {
    expect(detectImageType(data)?.mimeType).toBe(mimeType);
  });

  it.each([
    ["SVG, which can carry scripts", bytes("<svg xmlns='http://www.w3.org/2000/svg'/>")],
    ["a PDF", bytes("%PDF-1.7")],
    ["a RIFF file that is not WebP", bytes("RIFF", 0, 0, 0, 0, "WAVE")],
    ["an empty file", new Uint8Array()],
  ])("rejects %s", (_name, data) => {
    expect(detectImageType(data)).toBeNull();
  });
});

describe("imageFileName", () => {
  const png = { mimeType: "image/png", extension: "png" };

  it("keeps the base name and uses the detected type's extension", () => {
    expect(imageFileName("C:\\Users\\moi\\Vacances été.JPG", png)).toBe("Vacances été.png");
  });

  it("strips path and control characters", () => {
    expect(imageFileName('../../a<b>:"c|?*\u0007.png', png)).toBe("abc.png");
  });

  it("falls back to a generic name", () => {
    expect(imageFileName(undefined, png)).toBe("image.png");
    expect(imageFileName(".png", png)).toBe("image.png");
  });
});
