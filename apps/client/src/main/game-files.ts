// Valve's game data and Nostalgia's map pack, which the games read from this computer (content.ts). There are two sets of
// data: Counter-Strike's with Half-Life's, and Day of Defeat's. For each, a folder the player chose comes first, then
// Half-Life from Steam: the client looks in Steam's own folders and in every library they list, and reads the game where
// it is, never changing it. Without either, the first run downloads SteamCMD from Valve and, with it, the Half-Life
// dedicated server (app 90 with the set's mod, signed in anonymously) into a folder of the client's own: the files a
// Nostalgia Server downloads, by the same code (apps/server games/*/steam.ts). A download stopped half way carries on next
// time, as SteamCMD checks what it has. Then, for Counter-Strike's set, the map pack, the release this build pins
// (apps/server scripts/fetch-maps.ts).
import { execFile as execFileCallback, spawnSync } from "node:child_process";
import { promises as fs, readFileSync } from "node:fs";
import { join, posix, win32 } from "node:path";
import { promisify } from "node:util";
import { fetchPack, hasPack, MAP_PACK, type PackRelease } from "../../../server/scripts/fetch-maps.ts";
import { hasGameData as hasCs16 } from "../../../server/src/games/cs16/game-folder.ts";
import { downloadGame as downloadCs16 } from "../../../server/src/games/cs16/steam.ts";
import { hasGameData as hasDod } from "../../../server/src/games/dod/game-folder.ts";
import { downloadGame as downloadDod } from "../../../server/src/games/dod/steam.ts";
import { tar } from "../../../server/src/main/runtime.ts";
import type { LogLevel, Progress } from "../../../server/src/shared/types.ts";
import type { ClientPaths } from "./paths";
import type { ClientSettings } from "./settings";

const execFile = promisify(execFileCallback);

type Fetch = (url: string, init: { signal: AbortSignal }) => Promise<Response>;

const pathFor = (platform: NodeJS.Platform) => (platform === "win32" ? win32 : posix);

/** Steam's own folders on each system: where it keeps its first library, and the list of the others. */
export function steamRoots(platform: NodeJS.Platform, home: string, env: NodeJS.ProcessEnv = {}): string[] {
  const { join } = pathFor(platform);
  if (platform === "darwin") return [join(home, "Library", "Application Support", "Steam")];
  if (platform === "win32")
    return [
      join(env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "Steam"),
      join(env.ProgramFiles ?? "C:\\Program Files", "Steam"),
    ];
  return [
    join(home, ".steam", "steam"),
    join(home, ".local", "share", "Steam"),
    // Steam from Flathub.
    join(home, ".var", "app", "com.valvesoftware.Steam", ".local", "share", "Steam"),
  ];
}

/** The library folders a libraryfolders.vdf lists, unescaped. */
export const parseLibraryFolders = (text: string): string[] =>
  [...text.matchAll(/"path"\s+"((?:[^"\\]|\\.)*)"/g)].map((m) => (m[1] ?? "").replace(/\\(.)/g, "$1"));

/** Every folder Steam's Half-Life may be in, Steam's own first. */
export function steamGameFolders(
  platform: NodeJS.Platform,
  home: string,
  env: NodeJS.ProcessEnv = {},
  read: (file: string) => string = (file) => readFileSync(file, "utf8"),
): string[] {
  const { join } = pathFor(platform);
  const libraries = new Set<string>();
  for (const root of steamRoots(platform, home, env)) {
    libraries.add(root);
    for (const list of [join(root, "steamapps", "libraryfolders.vdf"), join(root, "config", "libraryfolders.vdf")]) {
      try {
        for (const library of parseLibraryFolders(read(list))) libraries.add(library);
      } catch {
        // No Steam here, or no list.
      }
    }
  }
  return [...libraries].map((library) => join(library, "steamapps", "common", "Half-Life"));
}

const STEAMCMD_FROM = "https://steamcdn-a.akamaihd.net/client/installer/";
/** Valve's SteamCMD for each system: its archive, and the file in it to run. */
export const STEAMCMD: Partial<Record<NodeJS.Platform, { archive: string; command: string }>> = {
  darwin: { archive: "steamcmd_osx.tar.gz", command: "steamcmd.sh" },
  linux: { archive: "steamcmd_linux.tar.gz", command: "steamcmd.sh" },
  win32: { archive: "steamcmd.zip", command: "steamcmd.exe" },
};

/**
 * SteamCMD as downloadGame runs it. On macOS it asks for the Linux server's files: only the game data in them is
 * used, which is the same on every system, and app 90's macOS support can't be relied on.
 */
export const steamCommand = (file: string, platform: NodeJS.Platform): string[] =>
  platform === "darwin" ? [file, "+@sSteamCmdForcePlatformType", "linux"] : [file];

/** A set of game data: Counter-Strike's, with Half-Life's own under it, or Day of Defeat's, with the same. */
export type GameSet = "cs16" | "dod";

/** Each set: a check for its files in a folder, their download, and what a folder that has them holds. */
export const GAME_SETS: Record<
  GameSet,
  {
    has: (folder: string) => boolean;
    download: typeof downloadCs16;
    holds: string;
    /** Its own folder's name among the client's (paths.ts), and among the settings when the player chose one. */
    path: "game" | "dod";
    setting: keyof ClientSettings;
  }
> = {
  cs16: { has: hasCs16, download: downloadCs16, holds: "valve and cstrike", path: "game", setting: "gameFolder" },
  dod: { has: hasDod, download: downloadDod, holds: "valve and dod", path: "dod", setting: "dodFolder" },
};
export const gameSets = Object.keys(GAME_SETS) as GameSet[];

/** Free space SteamCMD needs: the game data (about 600 MB, or 1 GB with Day of Defeat), SteamCMD itself, then the map pack. */
export const SPACE_FOR_GAME = 1_500_000_000;
/** Free space the map pack needs on its own: its archive, and the maps unpacked beside the folder. */
export const SPACE_FOR_PACK = 500_000_000;

/** What to do when SteamCMD never gets the game data, on systems where that has a usual cause. */
function steamHint(platform: NodeJS.Platform, arch: string): string {
  if (platform === "darwin" && arch === "arm64" && spawnSync("/usr/bin/arch", ["-x86_64", "/usr/bin/true"]).status)
    return " SteamCMD needs Rosetta on a Mac with Apple silicon: install it (softwareupdate --install-rosetta), then try again.";
  if (platform === "linux") return " On Linux, SteamCMD needs 32-bit libraries (lib32gcc-s1 on Debian and Ubuntu).";
  return "";
}

const gigabytes = (bytes: number) => `${(bytes / 1e9).toFixed(1)} GB`;

export type GameSource = "chosen" | "steam" | "download";
export type InstallStep = "steamcmd" | "game" | "maps";

export type GameFilesStatus = {
  /** Where each set of Valve's game data is read from, or null while there's none. */
  games: Record<GameSet, { folder: string; from: GameSource } | null>;
  /** The map pack this build pins is installed. */
  mapPack: boolean;
  /** What a running install does now, with its progress where it has one. */
  installing: { set: GameSet; step: InstallStep; progress: Progress | null } | null;
  /** The install's last line worth showing: what it did, or why it stopped. */
  note: { set: GameSet; message: string; level: LogLevel } | null;
};

export type GameFilesOptions = {
  paths: ClientPaths;
  /** Steam's Half-Life folders to look in, in order (steamGameFolders). */
  steam: readonly string[];
  /** The folders the player chose. One that holds both sets is read for both. */
  chosen?: () => ClientSettings;
  changed?: (status: GameFilesStatus) => void;
  platform?: NodeJS.Platform;
  arch?: string;
  fetch?: Fetch;
  release?: PackRelease;
  /** The maps the pack must hold (fetch-maps.ts's default: every map of the pack). */
  maps?: readonly string[];
  freeBytes?: (folder: string) => Promise<number>;
  download?: Partial<Record<GameSet, typeof downloadCs16>>;
};

const freeSpace = async (folder: string): Promise<number> => {
  const stats = await fs.statfs(folder);
  return stats.bavail * stats.bsize;
};

/** A progress report at most this often, in milliseconds: a download reports every chunk it reads. */
const PROGRESS_EVERY = 100;

export function createGameFiles(options: GameFilesOptions) {
  const {
    paths,
    steam,
    chosen = (): ClientSettings => ({}),
    changed = () => {},
    platform = process.platform,
    arch = process.arch,
    fetch: fetchFn = fetch,
    release = MAP_PACK,
    maps,
    freeBytes = freeSpace,
    download = {},
  } = options;
  let installing: GameFilesStatus["installing"] = null;
  let note: GameFilesStatus["note"] = null;
  let running: Promise<GameFilesStatus> | null = null;
  let abort: AbortController | null = null;
  let reported = 0;

  function game(set: GameSet): GameFilesStatus["games"][GameSet] {
    const { has, path, setting } = GAME_SETS[set];
    const settings = chosen();
    const picked = [settings[setting], settings.gameFolder, settings.dodFolder].find((folder) => folder && has(folder));
    if (picked) return { folder: picked, from: "chosen" };
    const found = steam.find(has);
    if (found) return { folder: found, from: "steam" };
    return has(paths[path]) ? { folder: paths[path], from: "download" } : null;
  }

  const status = (): GameFilesStatus => ({
    games: { cs16: game("cs16"), dod: game("dod") },
    mapPack: hasPack(paths.mapPack, release, maps),
    installing,
    note,
  });

  function step(set: GameSet, next: InstallStep): void {
    installing = { set, step: next, progress: null };
    changed(status());
  }

  function progress(value: Progress | null): void {
    if (!installing) return;
    installing = { ...installing, progress: value };
    const now = Date.now();
    if (value && value.done < value.total && now - reported < PROGRESS_EVERY) return;
    reported = now;
    changed(status());
  }

  const logFor =
    (set: GameSet) =>
    (message: string, level: LogLevel = "info") => {
      note = { set, message, level };
      changed(status());
    };

  async function needSpace(bytes: number): Promise<void> {
    const free = await freeBytes(paths.root);
    if (free < bytes)
      throw Error(`The game files need about ${gigabytes(bytes)} free on this disk, and it has ${gigabytes(free)}.`);
  }

  /** SteamCMD in the client's folder, downloaded the first time: SteamCMD updates itself when it runs. */
  async function steamCmd(set: GameSet, signal: AbortSignal): Promise<string> {
    const steamcmd = STEAMCMD[platform];
    if (!steamcmd)
      throw Error(`SteamCMD doesn't run on ${platform}. Choose a folder that holds ${GAME_SETS[set].holds}.`);
    const file = join(paths.steamCmd, steamcmd.command);
    if (await fs.stat(file).catch(() => null)) return file;
    const response = await fetchFn(STEAMCMD_FROM + steamcmd.archive, { signal });
    if (!response.ok) throw Error(`Downloading SteamCMD failed: HTTP ${response.status}.`);
    // Unpacked beside its folder, which it replaces whole, so a failed unpack leaves nothing that looks installed.
    const part = paths.steamCmd + ".part";
    await fs.rm(part, { recursive: true, force: true });
    await fs.mkdir(part, { recursive: true });
    const archive = join(part, steamcmd.archive);
    await fs.writeFile(archive, new Uint8Array(await response.arrayBuffer()));
    await execFile(tar, ["-xf", archive, "-C", part], { signal, windowsHide: true });
    await fs.rm(archive);
    await fs.rm(paths.steamCmd, { recursive: true, force: true });
    await fs.rename(part, paths.steamCmd);
    return file;
  }

  /** The pack's archive, read whole, reporting its progress. fetchPack checks its size and SHA-256. */
  async function packArchive(signal: AbortSignal): Promise<Uint8Array> {
    const response = await fetchFn(release.url, { signal });
    if (!response.ok || !response.body) throw Error(`Downloading the map pack failed: HTTP ${response.status}.`);
    const data = new Uint8Array(release.size);
    let done = 0;
    const reader = response.body.getReader();
    for (;;) {
      const { done: end, value } = await reader.read();
      if (end) break;
      if (done + value.length > release.size) throw Error("The map pack's archive is bigger than the one pinned.");
      data.set(value, done);
      done += value.length;
      progress({ stage: "downloading", done, total: release.size });
    }
    return data.subarray(0, done);
  }

  async function run(set: GameSet, signal: AbortSignal): Promise<void> {
    const log = logFor(set);
    const found = game(set);
    // The map pack is Counter-Strike's.
    const packed = set !== "cs16" || hasPack(paths.mapPack, release, maps);
    if (found && packed) return;
    await fs.mkdir(paths.root, { recursive: true });
    await needSpace((found ? 0 : SPACE_FOR_GAME - SPACE_FOR_PACK) + (packed ? 0 : SPACE_FOR_PACK));
    if (!found) {
      step(set, "steamcmd");
      const file = await steamCmd(set, signal);
      step(set, "game");
      const { path } = GAME_SETS[set];
      const fetchGame = download[set] ?? GAME_SETS[set].download;
      try {
        await fetchGame(steamCommand(file, platform), paths[path], log, signal, progress);
      } catch (error) {
        if (signal.aborted) throw error;
        throw Error((error as Error).message + steamHint(platform, arch), { cause: error });
      }
    }
    if (!packed) {
      step(set, "maps");
      log(`Downloading Nostalgia's map pack ${release.version}.`);
      await fetchPack(paths.mapPack, release, await packArchive(signal), maps);
      log(`Nostalgia's map pack ${release.version} is installed.`, "success");
    }
  }

  return {
    status,
    /** Installs what `set` is missing, or waits for the install already running. Resolves with how it went, never throws. */
    install(set: GameSet): Promise<GameFilesStatus> {
      if (running) return running;
      abort = new AbortController();
      const { signal } = abort;
      note = null;
      running = run(set, signal)
        .catch((error: unknown) => {
          note = signal.aborted
            ? { set, message: "Stopped. The download carries on from here next time.", level: "info" }
            : { set, message: (error as Error).message, level: "error" };
        })
        .then(() => {
          installing = null;
          running = null;
          abort = null;
          const now = status();
          changed(now);
          return now;
        });
      return running;
    },
    /** Stops an install, and resolves once it has. */
    async stop(): Promise<void> {
      abort?.abort();
      await running;
    },
  };
}

export type GameFiles = ReturnType<typeof createGameFiles>;
