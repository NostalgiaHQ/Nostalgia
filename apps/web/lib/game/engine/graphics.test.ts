import { describe, expect, it, vi } from "vitest";
import { NO_GRAPHICS, requireGraphics, type WebGLVersion } from "./graphics";

/** A canvas in a browser that offers `offered`, recording what it was asked for. */
function browser(...offered: WebGLVersion[]) {
  const asked: WebGLVersion[] = [];
  const loseContext = vi.fn();
  const canvas = {
    getContext: (version: WebGLVersion) => {
      asked.push(version);
      return offered.includes(version) ? { getExtension: () => ({ loseContext }) } : null;
    },
  };
  return { asked, loseContext, make: () => canvas };
}

describe("the check for 3D graphics", () => {
  it("passes with the version an engine needs, and gives the context back", () => {
    const { make, loseContext } = browser("webgl2");
    expect(() => requireGraphics(["webgl2"], make)).not.toThrow();
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it("says what to do in a browser without WebGL", () => {
    expect(() => requireGraphics(["webgl2", "webgl"], browser().make)).toThrow(NO_GRAPHICS);
  });

  it("takes the older version only from an engine that can use it", () => {
    const old = browser("webgl");
    expect(() => requireGraphics(["webgl2", "webgl"], old.make)).not.toThrow();
    expect(old.asked).toEqual(["webgl2", "webgl"]);
    expect(() => requireGraphics(["webgl2"], browser("webgl").make)).toThrow(NO_GRAPHICS);
  });
});
