// What Half-Life's client is built from, and how. Pure: cli.ts fetches the sources and runs the compiler.

/** FWGS's portable copy of Valve's SDK, at the last commit whose client needs no VGUI. Its weapons and movement are the
 * same as in the commit the server's library is built from (apps/server/native/sources.json), so prediction agrees. */
export const SDK = {
  repository: "https://github.com/FWGS/hlsdk-portable",
  revision: "343b09bc4de15ecf310ab97e759bfdef6e883bd8",
} as const;

/** The engine's (xash3d-fwgs 1.2.1) own Emscripten: a library must match the program that loads it. */
export const EMSCRIPTEN = "4.0.17";

/** The weapons players' games predict, from the server's sources. */
const PREDICTED = [
  "crossbow",
  "crowbar",
  "egon",
  "gauss",
  "glock",
  "handgrenade",
  "hornetgun",
  "mp5",
  "python",
  "rpg",
  "satchel",
  "shotgun",
  "squeakgrenade",
  "tripmine",
].map((weapon) => `dlls/${weapon}.cpp`);

/** Valve's windows and voice, which need VGUI, and the sample renderer. */
const LEFT_OUT = /(?:^|\/)(?:vgui_\w+|voice_\w+|GameStudioModelRenderer_Sample)\.cpp$/;

/** The sources to compile, out of every file in the SDK: what upstream's cl_dll/wscript picks without VGUI. */
export function clientSources(files: readonly string[]): string[] {
  const picked = files.filter(
    (file) =>
      (/^cl_dll\/.+\.cpp$/.test(file) ||
        /^game_shared\/[^/]+\.cpp$/.test(file) ||
        /^pm_shared\/[^/]+\.c$/.test(file)) &&
      !LEFT_OUT.test(file),
  );
  return [...picked, "public/safe_snprintf.c", ...PREDICTED].sort();
}

/** The switches the SDK's builds turn on (mod_options.txt), as the server's library has them. */
export const modOptions = (listed: string): string[] =>
  [...listed.matchAll(/^(\w+)=ON\b/gm)].map(([, name]) => `-D${name}`);

export function compileFlags(options: readonly string[]): string[] {
  const folders = [
    "cl_dll",
    "dlls",
    "common",
    "engine",
    "pm_shared",
    "game_shared",
    "public",
    "utils/fake_vgui/include",
  ];
  return [
    "-O3",
    "-fPIC",
    "-sSIDE_MODULE=1",
    "-fvisibility=hidden",
    "-fno-exceptions",
    ...folders.map((folder) => `-I${folder}`),
    "-DCLIENT_DLL",
    "-D_LINUX",
    "-DLINUX",
    "-DHAVE_STRLCPY",
    "-DHAVE_STRLCAT",
    "-Dstricmp=strcasecmp",
    "-Dstrnicmp=strncasecmp",
    "-D_snprintf=snprintf",
    "-D_vsnprintf=vsnprintf",
    `-DXASH_BUILD_COMMIT="${SDK.revision.slice(0, 8)}"`,
    '-DXASH_BUILD_BRANCH="nostalgia"',
    ...options,
    "-w",
  ];
}

/** What the page reads by name beside nostalgia.cpp's functions (apps/web/lib/game/engine). */
const READ_BY_NAME = ["gEngfuncs", "g_PlayerInfoList", "_ZN14CHudScoreboard17GetAllPlayersInfoEv"];

export const linkFlags = (): string[] => [
  "-O3",
  "-sSIDE_MODULE=1",
  ...READ_BY_NAME.map((name) => `-Wl,--export=${name}`),
];
