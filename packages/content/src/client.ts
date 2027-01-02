// The game client builds the web client runs, pinned by SHA-256: Counter-Strike's (cs16-client), and Half-Life's and Day of
// Defeat's clients, which we build (tools/goldsrc-client) and keep on releases, with Half-Life's server library
// (hlsdk-portable). Both packages were unpublished from npm on 2026-09-08 and their source repository is gone, so jsDelivr's cached copies are the only
// source; the pins make sure we keep using the exact bytes we tested.
// Counter-Strike's is GPL: the matching source must be offered when we ship it. The other two are under Valve's SDK
// licence, which must go with them (data/halflife-sdk-license.txt) and allows only giving them away free.
// Node only.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { EngineModuleName, WebMod } from "@nostalgia/protocol";
import { withoutFiles } from "./pack";

export const CS16_VERSION = "0.1.2";
export const HALFLIFE_VERSION = "0.0.2";
/** The release our build of Half-Life's client is on: its tag, on github.com/NostalgiaHQ/Nostalgia. */
export const HALFLIFE_CLIENT_RELEASE = "halflife-client-2026-12-28.2";
/** The one our build of Day of Defeat's client is on. */
export const DOD_CLIENT_RELEASE = "dod-client-2026-12-31";
const RELEASES = "https://github.com/NostalgiaHQ/Nostalgia/releases/download";

export type PinnedFile = {
  path: string;
  size: number;
  sha256: string;
  /** For a pack we leave files out of: the download's own pin, and the files that don't stay. */
  madeFrom?: { size: number; sha256: string; without: RegExp };
};

export const CS16_FILES: readonly PinnedFile[] = [
  {
    path: "cl_dlls/client_emscripten_wasm32.wasm",
    size: 489444,
    sha256: "3a8b26a14ce562ab3bcfbf2a8f57c2822ae04c2a134caedbb03355003ea5ecf7",
  },
  {
    path: "cl_dlls/menu_emscripten_wasm32.wasm",
    size: 494161,
    sha256: "d5802742d32b9295efa7479114798c832248c758ee4474af0dafaa2773d7d086",
  },
  {
    path: "dlls/cs_emscripten_wasm32.wasm",
    size: 1323625,
    sha256: "9c838823ddec4f65986a0f8e715d7b22f01e2e9dc9de59fe03752bcdebdc0b97",
  },
  {
    path: "extras.pk3",
    size: 15105934,
    sha256: "7fe2f8653ce835b4ce4331489560fc6199ff307962d2c8e7a5b5ca98fbe06107",
    // Without the training missions' maps and voices, which no server plays: 10 MB less for everyone who joins. The rest
    // of the package's pack is as it was.
    madeFrom: {
      size: 25111596,
      sha256: "49d5e00ce50ed01aace3a1c2035a2959c3f7e4457ca2b6c31d01e4cd2a7a5d69",
      without: /^(sound\/training\/|maps\/tr_)/,
    },
  },
];

/** What `npm run client -w @nostalgia/goldsrc-client -- halflife` builds. */
export const HALFLIFE_CLIENT: PinnedFile = {
  path: "cl_dll/client_emscripten_wasm32.wasm",
  size: 248362,
  sha256: "992350980f9f68ec01102fa4b84dd531e668f8d4aefd562f93aca2c1abdc80e7",
};

export const HALFLIFE_FILES: readonly PinnedFile[] = [
  HALFLIFE_CLIENT,
  {
    path: "dlls/hl_emscripten_wasm32.so",
    size: 1120979,
    sha256: "361a2af1966867b9821fa2245c57e8a5d93e118728f0e7dff8f9565e486d512e",
  },
];

/** What `npm run client -w @nostalgia/goldsrc-client -- dayofdefeat` builds. */
export const DOD_CLIENT: PinnedFile = {
  path: "cl_dlls/client_emscripten_wasm32.wasm",
  size: 457927,
  sha256: "1d6423c2cb0c7075915dd3d8d2d84b52f7cd4706ba18dd99a954ddbb37292756",
};

const sha256 = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

/** Why `data` isn't the pinned file, or undefined when it is. */
export function pinMismatch(pin: PinnedFile, data: Uint8Array): string | undefined {
  if (data.length !== pin.size) return `${pin.path}: ${data.length} bytes, expected ${pin.size}`;
  const hash = sha256(data);
  return hash === pin.sha256 ? undefined : `${pin.path}: sha256 ${hash}, expected ${pin.sha256}`;
}

type FetchOptions = {
  /** The files to fetch: Counter-Strike's client by default. */
  pins?: readonly PinnedFile[];
  /** Fetches one file's bytes by its path: from jsDelivr by default. */
  download?: (path: string) => Promise<Uint8Array>;
};

/**
 * Puts the pinned client files in `dir`, downloading those it lacks or that differ, and throws if a download isn't
 * the pinned file.
 */
export async function fetchClient(
  dir: string,
  { pins = CS16_FILES, download = jsDelivr(`cs16-client@${CS16_VERSION}/dist/cstrike`) }: FetchOptions = {},
): Promise<void> {
  for (const pin of pins) {
    const file = join(dir, pin.path);
    if (existsSync(file) && !pinMismatch(pin, readFileSync(file))) continue;
    const from = pin.madeFrom;
    const downloaded = await download(pin.path);
    const wrong = pinMismatch({ ...pin, ...from }, downloaded);
    if (wrong) throw new Error(`The game client download isn't the pinned file. ${wrong}`);
    const data = from ? withoutFiles(downloaded, from.without) : downloaded;
    const changed = pinMismatch(pin, data);
    if (changed) throw new Error(`The pack made from the game client download isn't the pinned one. ${changed}`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, data);
  }
}

const jsDelivr = (folder: string) => (path: string) => get(`https://cdn.jsdelivr.net/npm/${folder}/${path}`);

/** Half-Life's client is a file of our release, by its name alone; the rest of the package is jsDelivr's. */
export const halfLifeUrl = (path: string): string =>
  path === HALFLIFE_CLIENT.path
    ? `${RELEASES}/${HALFLIFE_CLIENT_RELEASE}/${basename(path)}`
    : `https://cdn.jsdelivr.net/npm/hlsdk-portable@${HALFLIFE_VERSION}/dist/${path}`;

const get = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
};

/** Where Half-Life's client and server library are kept under `cache`. Each release of the client has its own folder. */
export const halfLifeFolder = (cache: string): string => join(cache, HALFLIFE_CLIENT_RELEASE);

/** The same of Day of Defeat's client. */
export const dodFolder = (cache: string): string => join(cache, DOD_CLIENT_RELEASE);
export const dodUrl = (path: string): string => `${RELEASES}/${DOD_CLIENT_RELEASE}/${basename(path)}`;

/** Fetches the games' clients into folders of their own under `cache`, and says where each is. */
export async function fetchClients(cache: string): Promise<Record<"client" | "halflife" | "dod", string>> {
  const dirs = {
    client: join(cache, `cs16-client@${CS16_VERSION}`),
    halflife: halfLifeFolder(cache),
    dod: dodFolder(cache),
  };
  await Promise.all([
    fetchClient(dirs.client),
    fetchClient(dirs.halflife, { pins: HALFLIFE_FILES, download: (path) => get(halfLifeUrl(path)) }),
    fetchClient(dirs.dod, { pins: [DOD_CLIENT], download: (path) => get(dodUrl(path)) }),
  ]);
  return dirs;
}

/** A file of the engine package (xash3d-fwgs's dist folder), or of a game's client build. */
export type BuildFile = { from: "engine" | "client" | "halflife" | "dod"; path: string };

/** The licence that must go wherever a build's files do, in this package's data folder: Valve's SDK's for Half-Life and
 * Day of Defeat. */
export const BUILD_LICENSES: Readonly<Partial<Record<BuildFile["from"], string>>> = {
  halflife: "halflife-sdk-license.txt",
  dod: "halflife-sdk-license.txt",
};

const ENGINE = {
  xash: { from: "engine", path: "xash.wasm" },
  filesystem: { from: "engine", path: "filesystem_stdio.wasm" },
  render: { from: "engine", path: "libref_webgl2.wasm" },
} as const satisfies Partial<Record<EngineModuleName, BuildFile>>;

/** Where each engine module the content protocol names is, for Counter-Strike. */
export const ENGINE_MODULES: Readonly<Record<EngineModuleName, BuildFile>> = {
  ...ENGINE,
  menu: { from: "client", path: "cl_dlls/menu_emscripten_wasm32.wasm" },
  client: { from: "client", path: "cl_dlls/client_emscripten_wasm32.wasm" },
  server: { from: "client", path: "dlls/cs_emscripten_wasm32.wasm" },
};

/** Packs that ship with the engine and client builds rather than with the game, by the game path clients load. */
export const EXTRA_PACKS: Readonly<Record<string, BuildFile>> = {
  "valve/extras.pk3": { from: "engine", path: "valve/extras.pk3" },
  "cstrike/extras.pk3": { from: "client", path: "extras.pk3" },
};

/** What each game runs from the builds: its modules, and its packs by the game path clients load. */
export const GAME_BUILDS: Readonly<
  Record<WebMod, { modules: Readonly<Record<EngineModuleName, BuildFile>>; packs: Readonly<Record<string, BuildFile>> }>
> = {
  cstrike: { modules: ENGINE_MODULES, packs: EXTRA_PACKS },
  valve: {
    modules: {
      ...ENGINE,
      menu: { from: "engine", path: "libmenu.wasm" },
      client: { from: "halflife", path: "cl_dll/client_emscripten_wasm32.wasm" },
      server: { from: "halflife", path: "dlls/hl_emscripten_wasm32.so" },
    },
    packs: { "valve/extras.pk3": { from: "engine", path: "valve/extras.pk3" } },
  },
  dod: {
    modules: {
      ...ENGINE,
      menu: { from: "engine", path: "libmenu.wasm" },
      client: { from: "dod", path: DOD_CLIENT.path },
      // The engine opens a server library as it starts, and never asks this one for anything: the page only joins.
      server: { from: "halflife", path: "dlls/hl_emscripten_wasm32.so" },
    },
    packs: { "valve/extras.pk3": { from: "engine", path: "valve/extras.pk3" } },
  },
};

/** Every build file the games run, each once: what a build script puts beside the page. */
export const ALL_BUILD_FILES: readonly BuildFile[] = [
  ...new Map(
    Object.values(GAME_BUILDS)
      .flatMap(({ modules, packs }) => [...Object.values(modules), ...Object.values(packs)])
      .map((file) => [`${file.from}/${file.path}`, file]),
  ).values(),
];

/** The modules' and packs' files of a game, with each build's files in its folder of `dirs`: ContentSources' engine and
 * extras. */
export function buildFiles(
  dirs: Record<BuildFile["from"], string>,
  mod: WebMod = "cstrike",
): {
  engine: Record<EngineModuleName, string>;
  extras: Record<string, string>;
} {
  const at = ({ from, path }: BuildFile) => join(dirs[from], path);
  return {
    engine: Object.fromEntries(
      Object.entries(GAME_BUILDS[mod].modules).map(([name, file]) => [name, at(file)]),
    ) as Record<EngineModuleName, string>,
    extras: Object.fromEntries(Object.entries(GAME_BUILDS[mod].packs).map(([path, file]) => [path, at(file)])),
  };
}
