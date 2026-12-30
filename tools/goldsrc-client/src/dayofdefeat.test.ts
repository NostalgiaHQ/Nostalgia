import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DAY_OF_DEFEAT, dodSources } from "./dayofdefeat";

describe("Day of Defeat's client's sources", () => {
  it("are the HUD, the shared weapons and movement, without VGUI's windows", () => {
    const picked = dodSources([
      "cl_dll/hud.cpp",
      "cl_dll/hud.h",
      "cl_dll/dod/dod_hud.cpp",
      "cl_dll/vgui/dod_scoreboard.cpp",
      "cl_dll/voice_status.cpp",
      "cl_dll/saytext.cpp",
      "dlls/player.cpp",
      "dlls/wpn_shared/dod_garand.cpp",
      "pm_shared/pm_shared.cpp",
      "particleman/pman_main.cpp",
    ]);
    for (const file of [
      "cl_dll/hud.cpp",
      "cl_dll/dod/dod_hud.cpp",
      "dlls/wpn_shared/dod_garand.cpp",
      "pm_shared/pm_shared.cpp",
      "particleman/pman_main.cpp",
      "cl_dll/vgui/dod_localize.cpp",
      "3rdparty/MiniUTL/utlbuffer.cpp",
    ])
      expect(picked).toContain(file);
    expect(picked.filter((file) => /scoreboard|voice|saytext|\.h$|player/.test(file))).toEqual([]);
  });

  it("are built with our stand-in for VGUI ahead of each, and the switches the SDK turns on", () => {
    const flags = DAY_OF_DEFEAT.flags("CLIENT_WEAPONS=ON\nOTHER=OFF\n", "/native");
    expect(flags[flags.indexOf("-include") + 1]).toBe("/native/novgui.h");
    expect(flags).toContain("-DCLIENT_WEAPONS");
    expect(flags).not.toContain("-DOTHER");
  });
});

describe("what the page asks Day of Defeat's client for", () => {
  const read = (path: string) => readFileSync(join(import.meta.dirname, "..", "..", "..", path), "utf8");
  const folder = "tools/goldsrc-client/native/dayofdefeat";
  const native = readdirSync(join(import.meta.dirname, "..", "native", "dayofdefeat"))
    .filter((file) => file.endsWith(".cpp"))
    .map((file) => read(`${folder}/${file}`))
    .join("\n");
  const page = read("apps/web/lib/game/dod/client.ts");
  const players = read("apps/web/lib/game/engine/players.ts");

  it("is in the client by the names the page uses", () => {
    const asked = [...page.matchAll(/of\("(Nostalgia_\w+)"\)/g)].map(([, name]) => name);
    expect(asked).toHaveLength(5);
    for (const name of [...asked, "Nostalgia_RefreshPlayers"])
      expect(native).toMatch(new RegExp(`PAGE_EXPORT .*${name}\\(`));
    expect(players).toContain('"Nostalgia_RefreshPlayers"');
    for (const flag of DAY_OF_DEFEAT.link.filter((f) => f.includes("--export=")))
      expect(players).toContain(`"${flag.split("=").at(-1)}"`);
  });

  it("is as many numbers as the page reads", () => {
    const fields = page.match(/const FIELDS = \[([^\]]*)\]/)![1]!.match(/"\w+"/g)!;
    expect(native).toContain(`static int rgState[${fields.length}];`);
    expect([...native.matchAll(/rgState\[(\d+)\] =/g)].map(([, i]) => Number(i))).toEqual(fields.map((_, i) => i));
  });
});
