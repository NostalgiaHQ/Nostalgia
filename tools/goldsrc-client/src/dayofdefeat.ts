// What Day of Defeat's client is built from, and how: whamemer's restored copy of it on hlsdk-portable, without its VGUI
// menus, which our page's take the place of (native/dayofdefeat/novgui.h).
import { type Fix, modOptions, type Recipe, type Source } from "./build";

/** Its release 1.0.2. The server's library is built from the same author's sources (apps/server/native/sources.json). */
export const DOD_SDK = {
  repository: "https://github.com/whamemer/dod13-client",
  revision: "ffe5f652ad986bf86c44f350f19a86094fb81549",
} as const;

/** The text and lists its translations are read with. */
const MINI_UTL = {
  repository: "https://github.com/FWGS/MiniUTL",
  revision: "261460a7889a576c2b98fbc4c240a4e1d21b431d",
} as const;

/** Files of the client that are windows of VGUI, or that a file of ours takes the place of (chat). */
const LEFT_OUT = /^cl_dll\/(?:voice_status|saytext|readme)\.cpp$/;

/** The two files of cl_dll/vgui without VGUI in them: the words of the game, and who answers for its window. */
const VGUI_KEPT = ["cl_dll/vgui/dod_localize.cpp", "cl_dll/vgui/dodviewport_interface.cpp"];

const MINI_UTL_USED = ["bitstring", "generichash", "strtools", "utlbuffer", "utlmemory", "utlstring"];

/** The sources to compile, out of every file in the SDK: what its own CMakeLists.txt lists, without VGUI. */
export function dodSources(files: readonly string[]): string[] {
  const picked = files.filter(
    (file) =>
      (/^cl_dll\/(?:dod\/)?[^/]+\.cpp$/.test(file) ||
        /^dlls\/wpn_shared\/[^/]+\.cpp$/.test(file) ||
        /^pm_shared\/[^/]+\.cpp$/.test(file) ||
        /^particleman\/pman_\w+\.cpp$/.test(file)) &&
      !LEFT_OUT.test(file),
  );
  return [
    ...picked,
    ...VGUI_KEPT,
    ...MINI_UTL_USED.map((file) => `3rdparty/MiniUTL/${file}.cpp`),
    "dlls/dod_shared.cpp",
    "game_shared/vcs_info.c",
    "public/safe_snprintf.c",
  ].sort();
}

const FOLDERS = [
  ".",
  "dod",
  "../dlls",
  "../dlls/wpn_shared",
  "../common",
  "../engine",
  "../pm_shared",
  "../game_shared",
  "../public",
  "../particleman",
  "../3rdparty/MiniUTL",
];

export const dodFlags = (options: readonly string[], native: string): string[] => [
  "-O3",
  "-fPIC",
  "-sSIDE_MODULE=1",
  "-fvisibility=hidden",
  "-fno-exceptions",
  "-include",
  `${native}/novgui.h`,
  ...FOLDERS.map((folder) => `-I${folder}`),
  "-DCLIENT_DLL",
  "-D_LINUX",
  "-DLINUX",
  "-DHAVE_CMATH",
  "-DHAVE_TGMATH_H",
  "-DHAVE_STRLCPY",
  "-DHAVE_STRLCAT",
  "-Dstricmp=strcasecmp",
  "-Dstrnicmp=strncasecmp",
  "-D_snprintf=snprintf",
  "-D_vsnprintf=vsnprintf",
  '-DDOD13_VERSION="1.0.2"',
  `-DXASH_BUILD_COMMIT="${DOD_SDK.revision.slice(0, 8)}"`,
  '-DXASH_BUILD_BRANCH="nostalgia"',
  ...options,
  "-w",
];

/** What the page reads by name beside the native files' functions (apps/web/lib/game/engine/players.ts). */
const READ_BY_NAME = ["gEngfuncs", "g_PlayerInfoList"];

/**
 * A snowflake moves by the time since its last step, which nothing set for a new one: it was whatever its memory held.
 * Where that was no number, the flake went nowhere the engine can trace to, and its search for the wall it hit never
 * ended: the page froze on every map with snow (dod_kalt, dod_northbound, dod_zalec).
 */
export const SNOW: Fix = {
  path: "cl_dll/weather.cpp",
  find: "\tpParticle->m_bTouched = false;\n",
  put: "\tpParticle->m_bTouched = false;\n\tpParticle->m_flOldTime = gEngfuncs.GetClientTime();\n",
};

const source = (path: string): Source => ({ path, flags: path.endsWith(".cpp") ? ["-fno-rtti"] : [] });

export const DAY_OF_DEFEAT: Recipe = {
  name: "dayofdefeat",
  sdk: DOD_SDK,
  parts: { "3rdparty/MiniUTL": MINI_UTL },
  fixes: [SNOW],
  folder: "cl_dll",
  sources: (files) => dodSources(files).map(source),
  flags: (options, native) => dodFlags(modOptions(options), native),
  link: ["-O3", "-sSIDE_MODULE=1", ...READ_BY_NAME.map((name) => `-Wl,--export=${name}`)],
};
