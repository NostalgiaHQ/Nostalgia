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
  });

  it("are the character's plain one for a skin without a picture", async () => {
    const pack = zip({ "models/players/angelyss/icon_default.tga": PLAIN }, true);
    const show = vi.fn(async () => "blob:face");
    const faces = openPortraits([pack], show);
    expect(await faces("angelyss/dark")).toBe("blob:face");
    expect(await faces("angelyss/tanisha")).toBe("blob:face");
    expect(await faces("angelyss")).toBe("blob:face");
    expect(show).toHaveBeenCalledTimes(1);
    expect(await faces("nobody/dark")).toBeNull();
  });

  it("are those of the character the game draws for one it doesn't have, in the team's colour", async () => {
    // Told apart by the blue in the bottom left corner.
    const at = (icon: string, blue: number) => ({ [`models/players/sarge/icon_${icon}.tga`]: PLAIN.with(18, blue) });
    const show = async ({ pixels }: { pixels: Uint8ClampedArray }) => `blob:${pixels[10]}`;
    const faces = openPortraits([zip({ ...at("default", 1), ...at("red", 2) }, true)], show);
    expect(await faces("ayumi/red")).toBe("blob:2");
    expect(await faces("ayumi/pink")).toBe("blob:1");
    expect(await faces("arachna")).toBe("blob:1");
    expect(await faces("*james")).toBeNull();
  });

  it("are missing from what isn't a pack, without an error", async () => {
    const broken: PackFile = { size: 40, read: (_at, length) => new Uint8Array(length) };
    expect(await openPortraits([broken], async () => "x")("sarge")).toBeNull();
  });
});
