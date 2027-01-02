import { describe, expect, it } from "vitest";
import { releaseVersion } from "../packages/protocol/src/releases.ts";
import { devVersion, isNewest, newestRelease } from "./dev-version.ts";

it("knows an old release that is published after a newer one", () => {
  expect(isNewest("v2.22.0", ["v2.22.1", "v2.21.0", "engine-2026-12-31"])).toBe(false);
  expect(isNewest("v2.22.10", ["v2.22.9", "v2.3.0"])).toBe(true);
  expect(isNewest("v2.22.0", ["v2.22.0"])).toBe(true);
  expect(isNewest("v0.0.1", [])).toBe(true);
});

describe("a develop build's version", () => {
  it("follows the newest release, by number, whatever else is tagged", () => {
    expect(newestRelease(["dev", "engine-2026-12-22", "v2.9.0", "v2.30.0", "v2.30.0-rc.1", "v2.4.11"])).toBe("v2.30.0");
    expect(newestRelease(["dev", ""])).toBeNull();
  });

  it("is a pre-release of the next patch, numbered by the commits since", () => {
    expect(devVersion("v2.30.0", 4)).toBe("2.30.1-dev.4");
    expect(devVersion(null, 12)).toBe("0.0.1-dev.12");
  });

  it("isn't taken for a release by the version checks", () => {
    expect(releaseVersion(devVersion("v2.30.0", 4))).toBeNull();
  });
});
