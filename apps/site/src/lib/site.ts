// Where the site's links go: the repository, its releases and the sponsor pages, and the site's own sections.

import type { ListedGame, ListedGameServer } from "@nostalgia/protocol";

export const REPO = "https://github.com/NostalgiaHQ/Nostalgia";
export const LICENCE = `${REPO}/blob/main/LICENSE`;
export const RELEASES = `${REPO}/releases`;
/** Where Nostalgia is listed, and that directory's badge for a dark and a light page. */
export const SELF_HOSTED_CLUB = {
  page: "https://self-hosted.club/apps/nostalgia",
  dark: "https://self-hosted.club/badge/dark.svg",
  light: "https://self-hosted.club/badge/light.svg",
} as const;
export const SPONSOR = "https://github.com/sponsors/TautvydasDerzinskas";
export const COFFEE = "https://buymeacoffee.com/TautvydasDerzinskas";
export const IMAGE = "ghcr.io/nostalgiahq/nostalgia-game-server";
/** Another way to join: a Xash3D FWGS client with CS16Client, and the player's own game files. */
export const XASH_CLIENT = "https://github.com/FWGS/cs16-client#installation";

/**
 * The registry's list of every game's servers (`REGISTRY_PATH` and `ALL_GAMES_QUERY` in @nostalgia/protocol), written out so
 * the pages don't bundle Zod.
 */
export const LIST_PATH = "/api/servers?games=all";

/** The installers keep their file names on every release, so `latest/download/` always fetches the newest. */
const latest = (file: string) => `${RELEASES}/latest/download/${file}`;

export type Download = { os: "Windows" | "macOS" | "Linux"; detail: string; href: string; file: string };
const installer = (os: Download["os"], detail: string, file: string): Download => ({
  os,
  detail,
  file,
  href: latest(file),
});

/** Nostalgia's main way to host, always listed first: one container, set up on the Host page. */
export const DOCKER = "/host/#docker";

/** Nostalgia Server as a desktop app, after Docker (apps/server's electron-builder names). */
export const SERVER_APPS: readonly Download[] = [
  installer("Windows", "x64 installer", "nostalgia-game-server-windows-x64.exe"),
  installer("macOS", "Apple Silicon", "nostalgia-game-server-macos-arm64.dmg"),
  installer("Linux", "x64 AppImage", "nostalgia-game-server-linux-x64.AppImage"),
];

/** Nostalgia's game client, released with the server under the same version (apps/client's electron-builder names). */
export const CLIENT_APPS: readonly Download[] = [
  installer("Windows", "x64 installer", "nostalgia-client-windows-x64.exe"),
  installer("macOS", "Apple Silicon", "nostalgia-client-macos-arm64.dmg"),
  installer("Linux", "x64 AppImage", "nostalgia-client-linux-x64.AppImage"),
];

/** The Downloads page, opened on the visitor's system: the Play menus' "Download Nostalgia" goes here. */
export const CLIENT_DOWNLOADS = "/downloads/";

/**
 * The link that opens a server in Nostalgia's game client: `nostalgia://` and its address, `host:port` as the list gives it
 * (apps/client/src/main/link.ts reads it back, strictly).
 */
export const clientLink = (address: string): string => `nostalgia://${address}`;

/**
 * The page that plays a server of `game` in this browser tab, directly on its host (apps/browser-client). Half-Life runs
 * on Counter-Strike's engine, so one page plays both.
 */
export const webLink = (address: string, game: ListedGame = "cs16"): string =>
  `/play/${game === "quake3" ? `${game}/` : ""}?server=${encodeURIComponent(address).replace(/%3A/gi, ":")}`;

export type Section = "home" | "servers" | "host" | "games" | "downloads" | "docs";

/** The site's sections. The header links to all but Home, which its logo is. */
export const TABS: readonly { id: Section; label: string; href: string }[] = [
  { id: "home", label: "Home", href: "/" },
  { id: "servers", label: "Servers", href: "/servers/" },
  { id: "host", label: "Host a server", href: "/host/" },
  { id: "games", label: "Games", href: "/games/" },
  { id: "downloads", label: "Downloads", href: "/downloads/" },
  { id: "docs", label: "Docs", href: "/docs/" },
];

/**
 * How a listed server can be joined from here. The browser needs the server's certificate fingerprints; so does the game
 * client for Quake III Arena, which it joins as the browser does. The others' it reaches over UDP, always.
 */
export function waysIn({ game, fingerprints }: Pick<ListedGameServer, "game" | "fingerprints">) {
  const web = Boolean(fingerprints?.length);
  return { web, client: web || game !== "quake3" };
}
