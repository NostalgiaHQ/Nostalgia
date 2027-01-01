// Writes the rules as the server's plugin reads them: apps/server/native/plugins/td_rules.inc. A test fails when the two differ.
//   npm run td-rules
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  BOSS_LIVES,
  CREATURE_KINDS,
  CREATURES,
  type Group,
  LEVELS,
  MATCH,
  POWERS,
  PUDDLE_SHAPES,
  PUDDLES,
  ROUND_WAVES,
  SHINE_HEALTH,
  SUPER_BOUNTY,
  TURRET_KINDS,
  TURRETS,
  UPGRADES,
  waveOf,
} from "@nostalgia/protocol/towerDefence";

export const RULES_FILE = join(import.meta.dirname, "../../../apps/server/native/plugins/td_rules.inc");

const real = (value: number) => (Number.isInteger(value) ? `${value}.0` : String(value));
const upper = (name: string) => name.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase();

/** One list for each number of a table, in the table's order. */
function lists(prefix: string, rows: readonly Record<string, string | number>[], whole: readonly string[]): string[] {
  return Object.keys(rows[0] ?? {}).map((key) => {
    const values = rows.map((row) => row[key] ?? 0);
    if (typeof values[0] === "string")
      return `stock const ${prefix}_${upper(key)}[][] = { ${values.map((value) => `"${value}"`).join(", ")} }`;
    return whole.includes(key)
      ? `stock const ${prefix}_${upper(key)}[] = { ${values.join(", ")} }`
      : `stock const Float:${prefix}_${upper(key)}[] = { ${values.map((value) => real(Number(value))).join(", ")} }`;
  });
}

const defines = (prefix: string, values: Readonly<Record<string, number>>, whole: readonly string[]): string[] =>
  Object.entries(values).map(
    ([key, value]) => `#define ${prefix}_${upper(key)} ${whole.includes(key) ? value : real(value)}`,
  );

export function pawnRules(): string {
  const round = [...Array.from({ length: ROUND_WAVES }, (_, i) => waveOf(i + 1, 1)), waveOf(MATCH.waves, 1)];
  const each = (name: string, of: (group: Group) => string | number) => [
    `stock const ${name}[][] = {`,
    ...round.map(({ groups, order }) => `\t{ ${order.map((group) => of(groups[group]!)).join(", ")} },`),
    "}",
  ];
  return [
    "// Written by tools/td-maps/src/pawnRules.ts from packages/protocol/src/towerDefence/rules.ts. Change them there, then run",
    "// npm run td-rules.",
    "#if defined _td_rules_included",
    "\t#endinput",
    "#endif",
    "#define _td_rules_included",
    "",
    `enum { ${TURRET_KINDS.map((kind) => `TURRET_${upper(kind)}`).join(", ")}, TURRETS }`,
    ...lists("TURRET", Object.values(TURRETS), ["cost"]),
    "",
    ...defines("UPGRADE", UPGRADES, ["levels", "rampart"]),
    "",
    `enum { ${CREATURE_KINDS.map((kind) => `CREATURE_${upper(kind)}`).join(", ")}, CREATURES }`,
    ...lists("CREATURE", Object.values(CREATURES), ["size", "lives"]),
    "",
    ...defines("POWER", POWERS, Object.keys(POWERS)),
    `#define SHINE_HEALTH ${real(SHINE_HEALTH)}`,
    `#define SUPER_BOUNTY ${real(SUPER_BOUNTY)}`,
    `#define BOSS_LIVES ${BOSS_LIVES}`,
    "",
    "// The waves that come again and again, and at the end the match's last: how many creatures, how many step out at once,",
    "// and each one in the order they come: its kind, and whether it is super.",
    `#define ROUND_WAVES ${ROUND_WAVES}`,
    `#define WAVE_MOST ${Math.max(...round.map(({ order }) => order.length))}`,
    `stock const WAVE_COUNT[] = { ${round.map(({ order }) => order.length).join(", ")} }`,
    `stock const WAVE_TOGETHER[] = { ${round.map(({ together }) => together).join(", ")} }`,
    ...each("WAVE_KIND", ({ kind }) => `CREATURE_${upper(kind)}`),
    ...each("WAVE_SUPER", ({ powers }) => (powers ? 1 : 0)),
    "",
    ...defines("MATCH", MATCH, [
      "waves",
      "lives",
      "money",
      "firstBuild",
      "build",
      "clear",
      "clearGrowth",
      "maxTurrets",
    ]),
    "",
    ...defines("LEVEL", LEVELS, ["most", "need", "health"]),
    "",
    ...defines("PUDDLE", PUDDLES, Object.keys(PUDDLES)),
    `stock const PUDDLE_COLS[] = { ${PUDDLE_SHAPES.map(([cols]) => cols).join(", ")} }`,
    `stock const PUDDLE_ROWS[] = { ${PUDDLE_SHAPES.map(([, rows]) => rows).join(", ")} }`,
    "",
  ].join("\n");
}

if (process.argv[1] === import.meta.filename) writeFileSync(RULES_FILE, pawnRules());
