import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { downloadGame } from "../../../server/src/games/cs16/steam.ts";
import {
  createGameFiles,
  type GameFilesOptions,
  parseLibraryFolders,
  SPACE_FOR_GAME,
  steamCommand,
  steamGameFolders,
} from "./game-files";
import { clientPaths } from "./paths";

const folders: string[] = [];
const scratch = () => {
  const folder = mkdtempSync(join(tmpdir(), "nostalgia-game-files-"));
  folders.push(folder);
  return folder;
};
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function dodData(folder: string): string {
  for (const mod of ["valve", "dod"]) {
    mkdirSync(join(folder, mod), { recursive: true });
    writeFileSync(join(folder, mod, "gfx.wad"), "wad");
  }
  writeFileSync(join(folder, "dod", "liblist.gam"), 'game "Day of Defeat"');
  return folder;
}

function gameData(folder: string): string {
  mkdirSync(join(folder, "valve"), { recursive: true });
  mkdirSync(join(folder, "cstrike"), { recursive: true });
  writeFileSync(join(folder, "valve", "gfx.wad"), "wad");
  writeFileSync(join(folder, "cstrike", "liblist.gam"), 'game "Counter-Strike"');
  return folder;
}

/** A .tar.gz holding `files`, as a release would serve it. */
function archive(files: Record<string, string>): Buffer {
  const source = scratch();
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(source, name, ".."), { recursive: true });
    writeFileSync(join(source, name), text);
  }
  const file = join(scratch(), "a.tar.gz");
  execFileSync("tar", ["-czf", file, "-C", source, ...Object.keys(files)]);
  return readFileSync(file);
}

const pack = archive({ "cstrike/maps/fy_test.bsp": "bsp" });
const release = {
  version: "9.9.9",
  url: "https://example.test/pack.tar.gz",
  size: pack.length,
  sha256: createHash("sha256").update(pack).digest("hex"),
};
const steamcmd = archive({ "steamcmd.sh": "#!/bin/sh\n" });

function setup(overrides: Partial<GameFilesOptions> = {}) {
  const paths = clientPaths(join(scratch(), "userData"));
  const fetched: string[] = [];
  const runs: { command: readonly string[]; folder: string }[] = [];
  const download =
    (fill: (folder: string) => string): typeof downloadGame =>
    async (command, folder, log) => {
      runs.push({ command, folder });
      fill(folder);
      log("The game files downloaded.", "success");
    };
  const files = createGameFiles({
    paths,
    steam: [],
    platform: "linux",
    release,
    maps: ["fy_test"],
    freeBytes: async () => 10e9,
    download: { cs16: download(gameData), dod: download(dodData) },
    fetch: async (url) => {
      fetched.push(url);
      if (url === release.url) return new Response(new Uint8Array(pack));
      if (url.endsWith("steamcmd_linux.tar.gz") || url.endsWith("steamcmd_osx.tar.gz"))
        return new Response(new Uint8Array(steamcmd));
      return new Response("missing", { status: 404 });
    },
    ...overrides,
  });
  return { paths, files, fetched, runs };
}

describe("Steam's folders", () => {
  it("reads every library a libraryfolders.vdf lists", () => {
    const vdf = `"libraryfolders"\n{\n\t"0"\n\t{\n\t\t"path"\t\t"C:\\\\Program Files (x86)\\\\Steam"\n\t\t"apps"\n\t\t{\n\t\t\t"70"\t\t"1"\n\t\t}\n\t}\n\t"1"\n\t{\n\t\t"path"\t\t"D:\\\\Games \\"Steam\\""\n\t}\n}\n`;
    expect(parseLibraryFolders(vdf)).toEqual(["C:\\Program Files (x86)\\Steam", 'D:\\Games "Steam"']);
  });

  it("looks for Half-Life in each of Steam's own folders, then in each library that one lists", () => {
    const lists: Record<string, string> = {
      "/home/me/.local/share/Steam/steamapps/libraryfolders.vdf": '"path" "/mnt/games/Steam"',
    };
    const read = (file: string) => {
      const text = lists[file];
      if (text === undefined) throw Error("ENOENT");
      return text;
    };
    expect(steamGameFolders("linux", "/home/me", {}, read)).toEqual([
      "/home/me/.steam/steam/steamapps/common/Half-Life",
      "/home/me/.local/share/Steam/steamapps/common/Half-Life",
      "/mnt/games/Steam/steamapps/common/Half-Life",
      "/home/me/.var/app/com.valvesoftware.Steam/.local/share/Steam/steamapps/common/Half-Life",
    ]);
    expect(steamGameFolders("win32", "C:\\Users\\me", { "ProgramFiles(x86)": "E:\\Apps" }, read)[0]).toBe(
      "E:\\Apps\\Steam\\steamapps\\common\\Half-Life",
    );
  });

  it("asks SteamCMD on macOS for the Linux server's files", () => {
    expect(steamCommand("/s/steamcmd.sh", "darwin")).toEqual([
      "/s/steamcmd.sh",
      "+@sSteamCmdForcePlatformType",
      "linux",
    ]);
    expect(steamCommand("C:\\s\\steamcmd.exe", "win32")).toEqual(["C:\\s\\steamcmd.exe"]);
  });
});

describe("the game files", () => {
  it("uses Steam's Half-Life where it is, and fetches only the map pack", async () => {
    const steam = gameData(scratch());
    const { files, fetched, runs, paths } = setup({ steam: [join(scratch(), "none"), steam] });
    expect(files.status()).toMatchObject({ games: { cs16: { folder: steam, from: "steam" } }, mapPack: false });

    const done = await files.install("cs16");
    expect(done).toMatchObject({
      games: { cs16: { from: "steam" }, dod: null },
      mapPack: true,
      installing: null,
      note: { set: "cs16", level: "success" },
    });
    expect(fetched).toEqual([release.url]);
    expect(runs).toEqual([]);
    expect(readFileSync(join(paths.mapPack, "cstrike", "maps", "fy_test.bsp"), "utf8")).toBe("bsp");
  });

  it("puts a folder the player chose above Steam's", () => {
    const steam = gameData(scratch());
    const mine = gameData(scratch());
    const found = (gameFolder: string) =>
      setup({ steam: [steam], chosen: () => ({ gameFolder }) }).files.status().games.cs16;
    expect(found(mine)).toEqual({ folder: mine, from: "chosen" });
    expect(found(scratch())).toEqual({ folder: steam, from: "steam" });
  });

  it("reads Day of Defeat from Steam's Half-Life or a chosen folder that has it, and from its own otherwise", async () => {
    const both = dodData(gameData(scratch()));
    const { cs16, dod } = setup({ steam: [both] }).files.status().games;
    expect([cs16?.folder, dod?.folder]).toEqual([both, both]);
    expect(setup({ chosen: () => ({ gameFolder: both }) }).files.status().games.dod).toEqual({
      folder: both,
      from: "chosen",
    });

    const { files, fetched, runs, paths } = setup({ steam: [gameData(scratch())] });
    expect(files.status().games.dod).toBeNull();
    const done = await files.install("dod");
    expect(done).toMatchObject({ games: { dod: { folder: paths.dod, from: "download" } }, installing: null });
    expect(runs.map((run) => run.folder)).toEqual([paths.dod]);
    expect(paths.dod).not.toBe(paths.game);
    // The map pack is Counter-Strike's: it isn't fetched for this one.
    expect(fetched).toEqual([expect.stringContaining("steamcmd")]);
    expect(done.mapPack).toBe(false);
  });

  it("without Steam's game, downloads SteamCMD and the game data with it into its own folder", async () => {
    const steps: (string | undefined)[] = [];
    const { files, fetched, runs, paths } = setup({
      platform: "darwin",
      changed: (status) => steps.push(status.installing?.step),
    });
    const done = await files.install("cs16");
    expect(done.games.cs16).toEqual({ folder: paths.game, from: "download" });
    expect(done.mapPack).toBe(true);
    expect(fetched).toEqual(["https://steamcdn-a.akamaihd.net/client/installer/steamcmd_osx.tar.gz", release.url]);
    const steamcmd = join(paths.steamCmd, "steamcmd.sh");
    expect(runs).toEqual([{ command: [steamcmd, "+@sSteamCmdForcePlatformType", "linux"], folder: paths.game }]);
    expect(existsSync(steamcmd)).toBe(true);
    expect(existsSync(paths.steamCmd + ".part")).toBe(false);
    expect(new Set(steps)).toEqual(new Set(["steamcmd", "game", "maps", undefined]));

    // Installed: a second install has nothing to do.
    fetched.length = 0;
    await files.install("cs16");
    expect(fetched).toEqual([]);
  });

  it("says so, and downloads nothing, when the disk is short of space", async () => {
    const { files, fetched } = setup({ freeBytes: async () => SPACE_FOR_GAME / 2 });
    const done = await files.install("cs16");
    expect(done.note).toEqual({
      set: "cs16",
      level: "error",
      message: expect.stringMatching(/about 1\.5 GB free.*0\.8 GB/),
    });
    expect(fetched).toEqual([]);
  });

  it("refuses a map pack that isn't the release pinned, and installs nothing of it", async () => {
    const { files, paths } = setup({ steam: [gameData(scratch())], release: { ...release, sha256: "0".repeat(64) } });
    const done = await files.install("cs16");
    expect(done).toMatchObject({ mapPack: false, note: { level: "error" } });
    expect(existsSync(paths.mapPack)).toBe(false);
  });

  it("runs one install at a time, and a stopped one says it carries on next time", async () => {
    let release_: () => void = () => {};
    const { files } = setup({
      download: {
        cs16: (_command, _folder, _log, signal) =>
          new Promise((_resolve, reject) => {
            release_ = () => reject(Error("Game data download stopped."));
            signal.addEventListener("abort", () => release_());
          }),
      },
    });
    const first = files.install("cs16");
    expect(files.install("cs16")).toBe(first);
    // SteamCMD is fetched and unpacked first; wait for the game step rather than a fixed time.
    await vi.waitFor(() => expect(files.status().installing?.step).toBe("game"));
    await files.stop();
    expect((await first).note).toEqual({ set: "cs16", level: "info", message: expect.stringMatching(/carries on/) });
    expect(files.status().installing).toBeNull();
  });
});
