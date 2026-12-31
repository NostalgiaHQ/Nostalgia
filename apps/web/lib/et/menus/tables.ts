// Words and numbers of the scores and of the end of a match, as the tables write them.
import type { EndSide, PersonView, ScoreState, TalkView } from "../hud/view";
import { count, written } from "../hud/pieces";
import type { Room } from "./size";

/** A share as "27 %"; null: the game has not counted it. */
export const percent = (share: number | null): string => (share === null ? "–" : `${Math.round(share * 100)} %`);
const orDash = (number: number | null): string => (number === null ? "–" : written(number));

export const STATE_WORDS: Readonly<Record<NonNullable<ScoreState>, string>> = {
  ready: "ready",
  wounded: "wounded",
  waits: "waits",
  disguised: "in disguise",
  started: "just started",
  carries: "has the papers",
};

/** More than this on a side, and the lines stand closer. */
export const CROWDED = 10;
export const isCrowded = (sides: readonly { rows: readonly unknown[] }[]): boolean =>
  sides.some(({ rows }) => rows.length > CROWDED);

export type Fact = readonly [word: string, value: string];
/** One's numbers in a row. A server that doesn't tell the damage leaves dashes. */
export const factsOf = ({ kills, deaths, assists, accuracy, damage, taken }: PersonView): readonly Fact[] => [
  ["Kills", written(kills)],
  ["Deaths", written(deaths)],
  ["Helped", written(assists)],
  ["Accuracy", percent(accuracy)],
  ["Damage", orDash(damage)],
  ["Taken", orDash(taken)],
];

const TIMES: Readonly<Record<number, string>> = { 1: "once", 2: "twice" };
/** "In 17 min: 1 body blown up, killed yourself once, no team kills". */
export function deedsOf({ minutes, gibs, ownKills, teamKills }: PersonView, you: boolean): string {
  const self = you ? "yourself" : "themselves";
  const deeds = [
    `${gibs === 0 ? "no bodies" : count(gibs, "body", "bodies")} blown up`,
    ownKills === 0 ? `never killed ${self}` : `killed ${self} ${TIMES[ownKills] ?? `${ownKills} times`}`,
    teamKills === 0 ? "no team kills" : count(teamKills, "team kill"),
  ].join(", ");
  return minutes > 0 ? `In ${minutes} min: ${deeds}` : deeds.charAt(0).toUpperCase() + deeds.slice(1);
}

/** The parts that take turns at the end where there is no room for all. */
export const END_PARTS = ["all", "own", "best"] as const;
export type EndPart = (typeof END_PARTS)[number];

/** How many lines of what is said fit under the tables. */
export function talkRoom(room: Room, part: EndPart, crowded: boolean): number {
  if (room === "wide") return crowded ? 2 : 4;
  if (room === "low") return part === "own" ? 1 : part === "all" && crowded ? 0 : 2;
  return part === "all" && crowded ? 2 : 3;
}
export const lastTalk = (talk: readonly TalkView[], lines: number): readonly TalkView[] =>
  lines > 0 ? talk.slice(-lines) : [];

/** Whether anybody has a number the server tells only at the end. */
export const hasDeeds = (sides: readonly EndSide[]): boolean =>
  sides.some(({ rows }) => rows.some(({ kills }) => kills !== null));
