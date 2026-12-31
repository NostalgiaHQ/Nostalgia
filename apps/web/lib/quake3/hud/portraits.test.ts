import { describe, expect, it, vi } from "vitest";
import type { PackFile } from "../../shared/packFiles";
import { HEAD, PLAIN, zip } from "../../shared/packFixture";
import { openPortraits, portraitPath } from "./portraits";

describe("faces", () => {
  it("have a path for a plain name only", () => {
    expect(portraitPath("sarge")).toBe("models/players/sarge/icon_default.tga");
    expect(portraitPath("sarge/krusade")).toBe("models/players/sarge/icon_krusade.tga");
    expect(portraitPath("../../x")).toBeNull();
    expect(portraitPath("*james")).toBeNull();
  });

  it.each([false, true])("come from the last pack that has them, once (stored: %s)", async (stored) => {
    const name = "models/players/Sarge/icon_default.tga";
    const first = zip(
      { [name]: new Uint8Array(HEAD.with(2, 1)), "models/players/visor/icon_default.tga": PLAIN },
      stored,
    );
    const last = zip({ [name]: PLAIN }, stored);
    const show = vi.fn(async () => "blob:face");
    const faces = openPortraits([first, last], show);
    expect(await faces("sarge")).toBe("blob:face");
    expect(await faces("sarge")).toBe("blob:face");
    expect(show).toHaveBeenCalledTimes(1);
    expect(await faces("visor")).toBe("blob:face");
    expect(await faces("nobody")).toBeNull();
  });

  it("are missing from what isn't a pack, without an error", async () => {
    const broken: PackFile = { size: 40, read: (_at, length) => new Uint8Array(length) };
    expect(await openPortraits([broken], async () => "x")("sarge")).toBeNull();
  });
});
