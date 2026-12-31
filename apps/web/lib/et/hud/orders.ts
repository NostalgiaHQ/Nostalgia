// What the HUD and the menus ask of the server, as the commands it takes (Web_Send). The server counts players from 0 in
// votes and from 1 in fireteams.
import { type ClassName, classNumber, type Side } from "./classes";
import { escapeText } from "./text";
import type { Audience, Picks } from "./view";

/** The game cuts a longer chat text. */
const SAY_BYTES = 150;

/** Joins a side, or changes what one comes back as. Weapons by their numbers, 0 for the class's own. */
export const joinOrder = ({ side, cls, first, second }: Picks): string =>
  side === "watch" ? "team s 0 0 0" : `team ${side === "axis" ? "r" : "b"} ${classNumber(cls)} ${first} ${second}`;
/** The place to start from, as Start.id; 0: the server picks. */
export const startOrder = (id: number): string => `setspawnpt ${id}`;

const SAY: Readonly<Record<Audience, string>> = { all: "say", side: "say_team", fireteam: "say_buddy" };
/** What is typed, or null for nothing. Letters outside ASCII take more bytes than one sees, and the end goes. */
export function sayOrder(text: string, to: Audience): string | null {
  let said = "";
  for (const char of text.trim()) {
    const next = said + escapeText(char);
    if (next.length > SAY_BYTES) break;
    said = next;
  }
  return said ? `${SAY[to]} "${said}"` : null;
}

export const callOrder = (call: string, to: "all" | "side"): string => `${to === "all" ? "vsay" : "vsay_team"} ${call}`;
/** A call to the fireteam: to all of it, to one class, or to the mates picked. */
export const teamCallOrder = (call: string, cls: ClassName | null = null, clients: readonly number[] = []): string =>
  ["vsay_buddy", cls === null ? -1 : classNumber(cls), clients.length, ...clients, call].join(" ");

export type TeamAct = "create" | "leave" | "disband" | "privacy";
export const teamOrder = (act: TeamAct): string => `fireteam ${act}`;
export type MateAct = "invite" | "kick" | "warn" | "admin" | "propose";
export const mateOrder = (act: MateAct, client: number): string => `fireteam ${act} ${client + 1}`;
/** `slot`: as Fireteam.slot. */
export const applyOrder = (slot: number): string => `fireteam apply ${slot + 1}`;

/** What a player may call a vote for, by the server's names; `value`: the map. */
export type VoteCall =
  | "startmatch"
  | "map"
  | "matchreset"
  | "maprestart"
  | "shuffleteams"
  | "shuffleteams_norestart"
  | "swapteams"
  | "surrender"
  | "cointoss";
export const callVoteOrder = (call: VoteCall, value = ""): string =>
  value ? `callvote ${call} ${value}` : `callvote ${call}`;
export const voteOrder = (yes: boolean): string => `vote ${yes ? "yes" : "no"}`;
export const readyOrder = (yes: boolean): string => (yes ? "ready" : "notready");
/** Ready for the next map, at the end of one. */
export const END_READY = "imready";
/** Asks where one starts: the place asked for, and the one that will be. */
export const START_NOW = "getspawnpt";
export const SCORES = "score";
export const statisticsOrder = (client: number): string => `sgstats ${client}`;
export const hitsOrder = (client: number): string => `imws ${client}`;
/** Whom to watch; a side's first by its name. */
export const followOrder = (whom: number | "next" | "prev" | Side): string =>
  whom === "next" || whom === "prev" ? `follow${whom}` : `follow ${whom}`;
