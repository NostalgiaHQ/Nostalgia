// The voice menu: V, a digit for the group, a digit for the call; the original's letters work too. The names of the
// calls are the game's, the words here ours: what one hears comes from the game's own files (voiceList.ts).
import type { Sign } from "./art";
import { type ClassName, classOf } from "./classes";
import type { Match } from "./match";
import { callOrder, teamCallOrder } from "./orders";
import type { ListRow, ListView } from "./view";

/** The original's letter, the call's name in the game, our words, and the sign over who calls it. */
export type Call = readonly [letter: string, name: string, words: string, sign?: Sign];
interface Group {
  letter: string;
  name: string;
  to: "side" | "all";
  calls: readonly Call[];
}

/** In the order of their digits. */
const GROUP_IDS = ["statements", "requests", "commands", "talk", "all", "own", "objectives"] as const;
const GROUPS: Readonly<Record<(typeof GROUP_IDS)[number], Group>> = {
  statements: {
    letter: "S",
    name: "Statements",
    to: "side",
    calls: [
      ["P", "PathCleared", "Path cleared"],
      ["W", "EnemyWeak", "The enemy is weak"],
      ["C", "AllClear", "All clear"],
      ["I", "Incoming", "Incoming"],
      ["F", "FireInTheHole", "Fire in the hole", "dynamite"],
      ["D", "OnDefense", "I am defending"],
      ["A", "OnOffense", "I am attacking"],
      ["T", "TakingFire", "Taking fire"],
      ["M", "MinesCleared", "Mines cleared", "mine"],
      ["E", "EnemyDisguised", "Enemy in disguise", "disguise"],
    ],
  },
  requests: {
    letter: "R",
    name: "Requests",
    to: "side",
    calls: [
      ["M", "Medic", "Medic", "medic"],
      ["A", "NeedAmmo", "Ammo", "ammo"],
      ["B", "NeedBackup", "Backup", "team"],
      ["E", "NeedEngineer", "Engineer", "engineer"],
      ["C", "CoverMe", "Cover me", "soldier"],
      ["H", "HoldFire", "Hold fire", "lost"],
      ["W", "WhereTo", "Where to", "flag"],
      ["O", "NeedOps", "Covert Ops", "covertops"],
    ],
  },
  commands: {
    letter: "C",
    name: "Commands",
    to: "side",
    calls: [
      ["F", "FollowMe", "Follow me"],
      ["G", "LetsGo", "Let's go"],
      ["M", "Move", "Move"],
      ["C", "ClearPath", "Clear the path"],
      ["O", "DefendObjective", "Defend our objective", "flag"],
      ["D", "DisarmDynamite", "Defuse the dynamite", "dynamite"],
      ["N", "ClearMines", "Clear the mines", "mine"],
      ["R", "ReinforceOffense", "Reinforce the attack"],
      ["E", "ReinforceDefense", "Reinforce the defence"],
    ],
  },
  talk: {
    letter: "T",
    name: "Talk",
    to: "side",
    calls: [
      ["Y", "Affirmative", "Yes", "tick"],
      ["N", "Negative", "No", "lost"],
      ["T", "Thanks", "Thanks"],
      ["W", "Welcome", "You are welcome"],
      ["S", "Sorry", "Sorry"],
      ["O", "Oops", "Oops"],
    ],
  },
  all: {
    letter: "G",
    name: "To all",
    to: "all",
    calls: [
      ["Y", "Affirmative", "Yes", "tick"],
      ["N", "Negative", "No", "lost"],
      ["W", "EnemyWeak", "The enemy is weak"],
      ["H", "Hi", "Hi"],
      ["B", "Bye", "Bye"],
      ["S", "GreatShot", "Great shot"],
      ["C", "Cheer", "Cheer"],
    ],
  },
  own: { letter: "F", name: "My class", to: "side", calls: [] },
  objectives: {
    letter: "O",
    name: "Objectives",
    to: "side",
    calls: [
      ["A", "CommandAcknowledged", "On it", "tick"],
      ["D", "CommandDeclined", "Can't do it", "lost"],
      ["C", "CommandCompleted", "Done", "tick"],
      ["P", "DestroyPrimary", "Destroy the main objective", "dynamite"],
      ["S", "DestroySecondary", "Destroy the second objective", "dynamite"],
      ["X", "DestroyConstruction", "Destroy what they built", "dynamite"],
      ["M", "ConstructionCommencing", "I am building", "build"],
      ["R", "RepairVehicle", "Repair the vehicle", "build"],
      ["V", "DestroyVehicle", "Stop the vehicle", "tank"],
      ["E", "EscortVehicle", "Escort the vehicle", "tank"],
    ],
  },
};

/** Behind the last row of "To all", as in the original. */
const MORE: readonly Call[] = [
  ["T", "Thanks", "Thanks"],
  ["W", "Welcome", "You are welcome"],
  ["O", "Oops", "Oops"],
  ["S", "Sorry", "Sorry"],
  ["H", "HoldFire", "Hold your fire", "lost"],
  ["G", "GoodGame", "Good game"],
];
const OWN: Readonly<Record<ClassName, Call>> = {
  soldier: ["F", "IamSoldier", "I am a soldier", "soldier"],
  medic: ["F", "IamMedic", "I am a medic", "medic"],
  engineer: ["F", "IamEngineer", "I am an engineer", "engineer"],
  fieldops: ["F", "IamFieldOps", "I am a field ops", "fieldops"],
  covertops: ["F", "IamCovertOps", "I am a covert ops", "covertops"],
};

/** The calls to one class of the fireteam, and to all of it. */
export const CLASS_CALLS: Readonly<Record<ClassName, readonly Call[]>> = {
  soldier: [
    ["C", "FTCoverMe", "Cover me", "soldier"],
    ["F", "FTCoveringFire", "Give covering fire", "soldier"],
    ["M", "FTMortar", "Use the mortar", "heavyweapons"],
  ],
  medic: [
    ["H", "FTHealSquad", "Heal us", "medic"],
    ["M", "FTHealMe", "Heal me", "medic"],
    ["R", "FTReviveTeamMate", "Get them back up", "medic"],
    ["E", "FTReviveMe", "Get me back up", "medic"],
  ],
  engineer: [
    ["D", "FTDestroyObjective", "Blow it up", "dynamite"],
    ["R", "FTRepairObjective", "Repair it", "build"],
    ["C", "FTConstructObjective", "Build it", "build"],
    ["A", "FTDisarmDynamite", "Defuse the dynamite", "pliers"],
    ["L", "FTDeployLandmines", "Lay mines", "mine"],
    ["M", "FTDisarmLandmines", "Clear the mines", "mine"],
  ],
  fieldops: [
    ["A", "FTCallAirStrike", "Call an airstrike", "airstrike"],
    ["T", "FTCallArtillery", "Call artillery", "artillery"],
    ["R", "FTResupplySquad", "Give us ammunition", "ammo"],
    ["S", "FTResupplyMe", "Give me ammunition", "ammo"],
  ],
  covertops: [
    ["E", "FTExploreArea", "Scout the area", "binoculars"],
    ["D", "FTSatchelObjective", "Use a satchel on it", "satchel"],
    ["I", "FTInfiltrate", "Get behind them", "disguise"],
    ["U", "FTGoUndercover", "Take a uniform", "disguise"],
    ["S", "FTProvideSniperCover", "Cover us with the scope", "covertops"],
  ],
};
/** The letter of each class in the fireteam's menu. */
export const CLASS_LETTERS: Readonly<Record<ClassName, string>> = {
  soldier: "S",
  medic: "M",
  engineer: "E",
  fieldops: "F",
  covertops: "C",
};
export const TEAM_CALLS: readonly Call[] = [
  ["A", "FTAttack", "Attack", "flag"],
  ["B", "FTFallBack", "Fall back", "reinforcements"],
];

const known = new Map<string, { words: string; sign: Sign }>();
for (const [, name, words, sign] of [
  ...GROUP_IDS.flatMap((id): readonly Call[] => GROUPS[id].calls),
  ...MORE,
  ...Object.values(OWN),
  ...Object.values(CLASS_CALLS).flat(),
  ...TEAM_CALLS,
]) {
  const key = name.toLowerCase();
  if (!known.has(key)) known.set(key, { words, sign: sign ?? "voice" });
}

/** The sign over somebody who calls it. A soldier's would say what class they are, and not what they want. */
export const callSign = (call: string): Sign => {
  const sign = known.get(call.toLowerCase())?.sign ?? "voice";
  return sign === "soldier" ? "voice" : sign;
};
/** Our words for a call, for when the game's own are not at hand; empty for one we don't know. */
export const callWords = (call: string): string => known.get(call.toLowerCase())?.words ?? "";

/* ---- The lists ---- */

/** The digit of a row: 1 to 9, and 0 for the tenth. */
export const digit = (row: number): string => String((row + 1) % 10);

/** The digits that call a medic, behind the key of the voice menu: 2, 1. */
export const MEDIC_CALL: readonly string[] = [
  digit(GROUP_IDS.indexOf("requests")),
  digit(GROUPS.requests.calls.findIndex(([, name]) => name === "Medic")),
];

export const VOICE_LISTS = ["groups", ...GROUP_IDS, "more"] as const;
export type VoiceListId = (typeof VOICE_LISTS)[number];
export const isVoiceList = (id: string): id is VoiceListId => (VOICE_LISTS as readonly string[]).includes(id);

export const callRow = ([letter, , text, sign]: Call, row: number, order: string, signed = false): ListRow => ({
  key: digit(row),
  letter,
  sign: signed ? (sign ?? null) : null,
  text,
  more: "",
  locked: false,
  act: { is: "send", orders: [order] },
});
export const openRow = (
  row: number,
  letter: string,
  text: string,
  list: string,
  more = "",
  sign: Sign | null = null,
): ListRow => ({ key: digit(row), letter, sign, text, more, locked: false, act: { is: "open", list } });

/**
 * A list of the voice menu. `team`: the same calls for the fireteam only, out of its own menu: their lists have the
 * names of these with TEAM_PREFIX before them.
 */
export function voiceView(state: Match, id: VoiceListId, team = false): ListView {
  const opens = team ? "fireteam" : "voice";
  const list = (name: VoiceListId) => (team ? TEAM_PREFIX + name : name);
  const heard = (to: "all" | "side") => (team ? "your fireteam" : to === "all" ? "both sides" : "your side");
  const rowsOf = (calls: readonly Call[], to: "all" | "side") =>
    calls.map((call, row) => callRow(call, row, team ? teamCallOrder(call[1]) : callOrder(call[1], to)));
  if (id === "groups")
    return {
      opens,
      title: "Say",
      to: team ? "your fireteam" : "",
      back: team ? "calls" : null,
      rows: GROUP_IDS.map((group, row) => {
        const { letter, name, to } = GROUPS[group];
        return openRow(row, letter, name, list(group), to === "all" && !team ? "both sides" : "");
      }),
    };
  if (id === "more")
    return { opens, title: "To all, more", to: heard("all"), back: list("all"), rows: rowsOf(MORE, "all") };
  const { name, to } = GROUPS[id];
  const own = classOf(state.numbers?.class ?? 0) ?? "soldier";
  const rows = rowsOf(id === "own" ? [OWN[own]] : GROUPS[id].calls, to);
  if (id === "all") rows.push(openRow(rows.length, "G", "More", list("more")));
  return { opens, title: name, to: heard(to), back: list("groups"), rows };
}
export const TEAM_PREFIX = "say-";
