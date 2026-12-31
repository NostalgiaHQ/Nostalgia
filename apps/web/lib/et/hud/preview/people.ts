// The made-up players of the preview, and what they have done. The first eight are the Allies, "You" among them; the next
// eight the Axis; the rest fill a side to sixteen. Places are metres on the town (town.ts).
import type { ClassName, Side } from "../classes";
import type { Skill } from "../skills";
import { WP } from "../weapons";

export interface Man {
  client: number;
  name: string;
  side: Side;
  cls: ClassName;
  rank: number;
  weapon: number;
  at: readonly [x: number, y: number];
  heading: number;
  health: number;
  ping: number;
  bot: boolean;
  /** During the match, and at its end. */
  now: { xp: number; kills: number; deaths: number };
  end: { xp: number; kills: number; deaths: number; assists: number };
  medals: readonly Skill[];
  lives: number;
}

type Row = readonly [
  name: string,
  cls: ClassName,
  rank: number,
  weapon: number,
  at: readonly [number, number],
  heading: number,
  health: number,
  ping: number,
  now: readonly [xp: number, kills: number, deaths: number],
  end: readonly [xp: number, kills: number, deaths: number, assists: number],
  lives: number,
];
const { mp40, thompson, sten, mp34, mortar, garand } = {
  mp40: 3,
  thompson: 8,
  sten: 10,
  mp34: 54,
  mortar: 34,
  garand: 24,
};

const ALLIES: readonly Row[] = [
  ["You", "engineer", 1, thompson, [109, 86], 58, 84, 24, [47, 6, 5], [74, 11, 9, 4], 2],
  ["Kowalski", "medic", 2, thompson, [98.6, 91.4], 66, 96, 31, [63, 4, 6], [112, 9, 11, 9], 3],
  ["Reyes", "covertops", 2, sten, [156, 70], 262, 41, 48, [51, 9, 4], [96, 19, 8, 3], 1],
  ["Dunn", "soldier", 1, thompson, [117, 71], 90, 0, 35, [38, 7, 9], [70, 14, 17, 5], 0],
  ["Miller", "soldier", 1, mortar, [97, 77], 95, 88, 52, [33, 6, 5], [61, 12, 12, 4], 2],
  ["Hale", "soldier", 1, thompson, [115, 95], 40, 104, 29, [29, 5, 2], [58, 10, 4, 2], 4],
  ["Novak", "engineer", 0, garand, [84, 87], 70, 110, 66, [17, 2, 6], [41, 5, 12, 6], -1],
  ["Ortiz", "covertops", 0, sten, [73, 74], 110, 97, 88, [12, 3, 7], [35, 8, 13, 2], 1],
];
const AXIS: readonly Row[] = [
  ["Brandt", "soldier", 2, mp40, [137, 71], 250, 100, 27, [66, 12, 5], [108, 23, 11, 7], 3],
  ["Weber", "fieldops", 2, mp40, [139, 86], 285, 100, 33, [55, 9, 6], [89, 17, 12, 5], 1],
  ["Vogel", "engineer", 1, mp40, [150, 60], 180, 100, 41, [41, 5, 7], [72, 9, 14, 2], 2],
  ["Kruse", "covertops", 1, mp34, [173, 82], 268, 100, 38, [36, 4, 5], [66, 8, 10, 8], 0],
  ["Lang", "soldier", 1, mp40, [184, 46], 200, 100, 57, [28, 6, 6], [52, 11, 13, 5], 2],
  ["Huber", "engineer", 1, mp40, [186, 100], 300, 100, 44, [24, 3, 4], [49, 6, 9, 2], -1],
  ["Seidel", "covertops", 0, mp34, [142, 104], 320, 100, 71, [15, 3, 5], [33, 7, 11, 3], 1],
  ["Roth", "soldier", 0, mp40, [214, 78], 270, 100, 93, [9, 2, 5], [21, 4, 13, 1], 3],
];
/** Fills a side to sixteen: name, class, rank. */
const RESERVES: Readonly<Record<Side, readonly (readonly [string, ClassName, number])[]>> = {
  allies: [
    ["Carter", "medic", 1],
    ["Boyd", "fieldops", 1],
    ["Sikora", "soldier", 1],
    ["Lindgren", "engineer", 1],
    ["Marsh", "medic", 0],
    ["Doyle", "fieldops", 0],
    ["Whitlock", "soldier", 0],
    ["Pace", "engineer", 0],
  ],
  axis: [
    ["Albrecht", "medic", 1],
    ["Keller", "fieldops", 1],
    ["Fuchs", "soldier", 1],
    ["Dietrich", "engineer", 1],
    ["Hahn", "medic", 0],
    ["Pohl", "fieldops", 0],
    ["Schuster", "soldier", 0],
    ["Ziegler", "covertops", 0],
  ],
};
const BOTS: ReadonlySet<string> = new Set(["Novak", "Ortiz", "Lang", "Huber", "Seidel", "Roth"]);
const MEDALS: Readonly<Record<string, readonly Skill[]>> = {
  Kowalski: ["battlesense", "firstaid"],
  Brandt: ["lightweapons", "lightweapons"],
  Reyes: ["disguise"],
};
/** Names as players choose them: the game allows 35 letters. The first five are the fireteam's. */
const LONG: Readonly<Record<string, string>> = {
  Kowalski: "Maximilian",
  Reyes: "SergeantBaker",
  Dunn: "Night_Witch_41",
  Lindqvist: "xX_PanzerFaust_Xx",
  Novak: "TheVeryLongNickname2003",
  Hale: "Captain Hale of the 5th",
  Brandt: "xX_StahlHelm_Xx",
  Vogel: "The_Longest_Name_The_Game_Allows_35",
  Kruse: "=[KSK]=Oberleutnant.Kruse",
};

const man = (side: Side, client: number, row: Row): Man => {
  const [name, cls, rank, weapon, at, heading, health, ping, now, end, lives] = row;
  return {
    client,
    name,
    side,
    cls,
    rank,
    weapon,
    at,
    heading,
    health,
    ping,
    bot: BOTS.has(name),
    now: { xp: now[0], kills: now[1], deaths: now[2] },
    end: { xp: end[0], kills: end[1], deaths: end[2], assists: end[3] },
    medals: MEDALS[name] ?? [],
    lives,
  };
};
const reserve = (side: Side, from: number): Man[] =>
  RESERVES[side].map(([name, cls, rank], i) => {
    const row = i < 4 ? 32 + i * 9 : 100 + (i - 4) * 9;
    const x = side === "allies" ? 40 + i * 6 : 200 - i * 5;
    const [xp, kills, deaths] = [34 - i * 4, 6 - Math.floor(i / 2), 4 + (i % 4)] as const;
    const gun = side === "allies" ? thompson : cls === "covertops" ? mp34 : mp40;
    return man(side, from + i, [
      name,
      cls,
      rank,
      gun,
      [x, row],
      90,
      100,
      30 + i * 9,
      [xp, kills, deaths],
      [xp + 9, kills + 2, deaths + 3, 2],
      2,
    ]);
  });

export interface Cast {
  men: 8 | 16;
  friends: 0 | 3 | 5;
  long: boolean;
}
export const YOU = 0;
/** The players by their numbers, and who is in the fireteam. */
export function people({ men, friends, long }: Cast): { all: readonly Man[]; fireteam: readonly number[] } {
  const all = [
    ...ALLIES.map((row, i) => man("allies", i, row)),
    ...AXIS.map((row, i) => man("axis", 8 + i, row)),
    ...(men === 16 ? [...reserve("allies", 16), ...reserve("axis", 24)] : []),
  ];
  // A fireteam of six has a field ops too.
  const five = friends === 5 ? { name: "Lindqvist", cls: "fieldops" as const, health: 78, weapon: thompson } : {};
  const named = all.map((one) => (one.client === 4 ? { ...one, ...five } : one));
  return {
    all: long ? named.map((one) => ({ ...one, name: LONG[one.name] ?? one.name })) : named,
    fireteam: friends === 0 ? [] : friends === 3 ? [1, 2, 3] : [1, 2, 3, 4, 6],
  };
}
/** Who only watches: a name and the ping; null: still joining. */
export const WATCHING = [
  { client: 62, name: "Berg", ping: 22 },
  { client: 63, name: "Tomsen", ping: null },
] as const;
export const GUNS = { mp40, thompson, sten, mp34, mortar, garand, colt: 7, scoped: 25, ...WP } as const;
