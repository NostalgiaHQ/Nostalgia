import { describe, expect, it } from "vitest";
import { sizeNote } from "./sizeNote";

describe("the picture size's note", () => {
  it("says what it draws in this window and how much lighter that is", () => {
    const box = { width: 1440, height: 900, ratio: 2 };
    expect(sizeNote("720", box)).toMatchObject({ size: "1152 × 720", note: expect.stringContaining("6.3× fewer") });
    expect(sizeNote("native", box)).toEqual({ size: "2880 × 1800", note: "every pixel this window has.", share: 1 });
  });

  it("doesn't promise frames where a size draws every pixel anyway", () => {
    expect(sizeNote("1080", { width: 1280, height: 720, ratio: 1 }).share).toBe(1);
  });
});
