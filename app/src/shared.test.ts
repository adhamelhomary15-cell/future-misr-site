import { describe, expect, it } from "vitest";
import { driveThumbnail, noUndef, normalizeEgyptianPhone, toInternationalPhone } from "./data/shared";

describe("shared data helpers", () => {
  it("normalizes Egyptian phones", () => {
    expect(normalizeEgyptianPhone("01012345678")).toBe("01012345678");
    expect(toInternationalPhone("01012345678")).toBe("201012345678");
  });
  it("rejects invalid Egyptian phones", () => {
    expect(() => normalizeEgyptianPhone("123")).toThrow();
  });
  it("removes undefined recursively", () => {
    expect(noUndef({ a: 1, b: undefined, c: { d: undefined, e: 2 } })).toEqual({ a: 1, c: { e: 2 } });
  });
  it("creates Google Drive thumbnails", () => {
    expect(driveThumbnail("https://drive.google.com/file/d/abc123/view")).toContain("abc123");
    expect(driveThumbnail("data:image/jpeg;base64,AA").startsWith("data:")).toBe(true);
  });
});
