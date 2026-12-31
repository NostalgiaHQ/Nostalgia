// The launcher's words for sizes, progress, players and ping.
import type { ListedGame } from "@nostalgia/protocol";
import type { GameFilesStatus, GameSet } from "../../shared/api";
import type { ServerRow } from "./list";

/** "8.4 MB", or "612 MB" from 10 MB up. */
export function megabytes(bytes: number): string {
  const mb = bytes / 1e6;
  return mb < 10 ? `${mb.toFixed(1)} MB` : `${Math.round(mb)} MB`;
}

/** What a running install says it does, and how far it is, 0 to 1, where it can tell. */
export function installLine(installing: Omit<NonNullable<GameFilesStatus["installing"]>, "set">): {
  text: string;
  done?: number;
} {
  const { step, progress } = installing;
  const part = progress && progress.total > 0 ? ` · ${megabytes(progress.done)} of ${megabytes(progress.total)}` : "";
  const done = progress && progress.total > 0 ? Math.min(1, progress.done / progress.total) : undefined;
  if (step === "steamcmd") return { text: "Getting SteamCMD from Valve" };
  if (step === "maps") return { text: `Getting Nostalgia's map pack${part}`, done };
  if (!progress) return { text: "Signing in to Steam anonymously" };
  if (progress.stage === "updating SteamCMD") return { text: `Updating SteamCMD${part}`, done };
  return { text: `Getting the game files from Steam, ${progress.stage}${part}`, done };
}

/** How a ping reads: good under 50 ms, fair under 100, poor above. */
export const pingLevel = (ping: number): "good" | "warn" | "bad" => (ping < 50 ? "good" : ping < 100 ? "warn" : "bad");

/** A row's ping as the list shows it. */
export const pingText = (ping: number | null | undefined): string =>
  typeof ping === "number" ? `${ping} ms` : ping === null ? "No answer" : "…";

/** "12 of 20", or "3 + 2 bots of 20" when bots play. */
export function playersText({ players, bots, slots }: Pick<ServerRow, "players" | "bots" | "slots">): string {
  const playing = Math.min(bots, players);
  const more = playing ? ` + ${playing} bot${playing === 1 ? "" : "s"}` : "";
  return `${players - playing}${more} of ${slots}`;
}

/** The set of files a game needs on this computer; none for a game whose servers send its files. */
export const SET_FOR: Record<ListedGame, GameSet | undefined> = {
  cs16: "cs16",
  quake3: undefined,
  hldm: "cs16",
  dod: "dod",
  et: undefined,
  openarena: undefined,
};

const SIZES: Record<GameSet, string> = { cs16: "about 700 MB", dod: "about 1 GB" };

/** Whether a set's files are all here, and where they are or what they take. */
export function filesOf({ games, mapPack }: GameFilesStatus, set: GameSet): { ready: boolean; text: string } {
  const game = games[set];
  if (!game)
    return {
      ready: false,
      text: `Free from Steam, with no account: ${SIZES[set]}. Or use a Half-Life folder you have.`,
    };
  const found = {
    steam: "Found in your Steam library",
    chosen: "In the folder you chose",
    download: "Downloaded from Steam",
  }[game.from];
  return mapPack || set !== "cs16"
    ? { ready: true, text: found }
    : { ready: false, text: `${found}. Its map pack is to come, 106 MB.` };
}
