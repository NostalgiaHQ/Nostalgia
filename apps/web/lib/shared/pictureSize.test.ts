import { describe, expect, it } from "vitest";
import { pictureSize } from "./pictureSize";

const RETINA = { width: 1440, height: 900, ratio: 2 };

describe("the picture's size", () => {
  it("follows the window's shape, whatever its height", () => {
    expect(pictureSize({ size: "720" }, RETINA)).toEqual({ width: 1152, height: 720 });
    expect(pictureSize({ size: "1080" }, RETINA)).toEqual({ width: 1728, height: 1080 });
    expect(pictureSize({ size: "native" }, RETINA)).toEqual({ width: 2880, height: 1800 });
    expect(pictureSize({ size: "1080" }, { width: 2560, height: 1080, ratio: 1 })).toEqual({
      width: 2560,
      height: 1080,
    });
  });

  it("is never more than the screen has, nor nothing", () => {
    expect(pictureSize({ size: "1080" }, { width: 1280, height: 720, ratio: 1 })).toEqual({ width: 1280, height: 720 });
    expect(pictureSize({ size: "720" }, { width: 0, height: 0, ratio: 1 })).toEqual({ width: 1, height: 1 });
  });
});
