import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { modOptions } from "./build";
import { clientSources, compileFlags, linkFlags } from "./halflife";

describe("Half-Life's client's sources", () => {
  it("are the HUD, the shared code and the weapons a player's game predicts, without what needs VGUI", () => {
    const picked = clientSources([
      "cl_dll/hud.cpp",
      "cl_dll/hl/hl_weapons.cpp",
      "cl_dll/hud.h",
      "cl_dll/vgui_TeamFortressViewport.cpp",
      "cl_dll/voice_status.cpp",
      "cl_dll/GameStudioModelRenderer_Sample.cpp",
      "game_shared/voice_banmgr.cpp",
      "game_shared/vcollide.cpp",
      "pm_shared/pm_shared.c",
      "dlls/player.cpp",
      "engine/eiface.cpp",
    ]);
    for (const file of [
      "cl_dll/hud.cpp",
      "cl_dll/hl/hl_weapons.cpp",
      "game_shared/vcollide.cpp",
      "pm_shared/pm_shared.c",
    ])
      expect(picked).toContain(file);
    expect(picked).toContain("dlls/crossbow.cpp");
    expect(picked.filter((file) => /vgui|voice|_Sample|\.h$|player|eiface/.test(file))).toEqual([]);
  });

  it("take the switches the SDK turns on", () => {
    const options = modOptions(
      "# comment=ON\nBARNACLE_FIX_VISIBILITY=OFF # why\nCLIENT_WEAPONS=ON # why\nCROWBAR_IDLE_ANIM=OFF\n",
    );
    expect(options).toEqual(["-DCLIENT_WEAPONS"]);
    expect(compileFlags(options)).toContain("-DCLIENT_WEAPONS");
  });
});

describe("what the page asks Half-Life's client for", () => {
  const read = (path: string) => readFileSync(join(import.meta.dirname, "..", "..", "..", path), "utf8");
  const native = ["nostalgia", "cannon"]
    .map((file) => read(`tools/goldsrc-client/native/halflife/${file}.cpp`))
    .join("\n");
  const page = read("apps/web/lib/game/halflife/client.ts");

  it("is in the client by the names the page uses", () => {
    const asked = [...page.matchAll(/of\("(Nostalgia_\w+)"\)/g)].map(([, name]) => name);
    expect(asked).toHaveLength(3);
    for (const name of asked) expect(native).toMatch(new RegExp(`PAGE_EXPORT .*${name}\\(`));
    const players = read("apps/web/lib/game/engine/players.ts");
    for (const flag of linkFlags().filter((f) => f.includes("--export=")))
      expect(players).toContain(`"${flag.split("=").at(-1)}"`);
  });

  it("is as many numbers as the page reads", () => {
    const fields = page.match(/const FIELDS = \[([^\]]*)\]/)![1]!.match(/"\w+"/g)!;
    expect(native).toContain(`static int rgState[${fields.length}];`);
    expect([...native.matchAll(/rgState\[(\d+)\] =/g)].map(([, i]) => Number(i))).toEqual(fields.map((_, i) => i));
  });
});
