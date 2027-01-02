// Writes the rules as the server's plugin reads them: apps/server/native/plugins/td_rules.inc. A test fails when the two differ.
//   npm run td-rules
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  BOSS_LIVES,
  CRATES,
  CREATURE_LOOKS,
  CREATURE_KINDS,
  CREATURES,
  CRYSTAL_LIGHT,
  CRYSTAL_STAGES,
  GROUND_STEP,
  type Group,
  LEVELS,
  MAP_RULES,
  MATCH,
  PLAN_MOST,
  POWERS,
  PRIZES,
  PUDDLE_SHAPES,
  PUDDLES,
  RULE_SET_NAMES,
  RULE_SETS,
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

/** A game file as the server names it: without the game's folder. */
const inGame = (file = "") => file.replace(/^\w+\//, "");

/** How creatures look, kind by kind; their models in one list, with where each kind's begin and how many it has. */
function looks(): string[] {
  const all = CREATURE_KINDS.map((kind) => CREATURE_LOOKS[kind]);
  const rows = all.map((look) => ({
    walk: look.walk.at,
    stride: look.stride,
    tall: look.tall,
    wide: look.wide,
    raised: look.raised ?? 0,
    faces: look.faces ?? 0,
    hover: look.hover ?? 0,
    heads: look.heads ?? 0,
    skins: look.skins ?? 0,
    body: look.body ?? 0,
    models: look.models.length,
    modelFrom: all.slice(0, all.indexOf(look)).reduce((sum, { models }) => sum + models.length, 0),
    dies: look.dies,
    rifle: inGame(look.rifle),
    trails: look.trail ? 1 : 0,
  }));
  const text = (values: readonly string[]) => `{ ${values.map((value) => `"${value}"`).join(", ")} }`;
  return [
    ...lists("LOOK", rows, ["walk", "heads", "skins", "body", "models", "modelFrom", "trails"]),
    `stock const LOOK_MODEL[][] = ${text(all.flatMap(({ models }) => models.map(inGame)))}`,
    `stock const LOOK_TRAIL[][] = { ${all.map(({ trail = [0, 0, 0] }) => `{ ${trail.join(", ")} }`).join(", ")} }`,
  ];
}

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
    ...lists("TURRET", Object.values(TURRETS), ["cost", "jumps"]),
    "",
    ...defines("UPGRADE", UPGRADES, ["levels", "rampart"]),
    "",
    `enum { ${CREATURE_KINDS.map((kind) => `CREATURE_${upper(kind)}`).join(", ")}, CREATURES }`,
    ...lists("CREATURE", Object.values(CREATURES), ["size", "lives", "flies"]),
    "",
    "// How each looks (looks.ts).",
    ...looks(),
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
    "// What some maps play by instead (RULE_SETS): the first are everyone else's.",
    ...lists("RULES", Object.values(RULE_SETS), ["turrets", "money", "players"]),
    `stock const RULES_MAP[][] = { ${Object.keys(MAP_RULES)
      .map((map) => `"${map}"`)
      .join(", ")} }`,
    `stock const RULES_OF_MAP[] = { ${Object.values(MAP_RULES)
      .map((name) => RULE_SET_NAMES.indexOf(name))
      .join(", ")} }`,
    "",
    ...defines("LEVEL", LEVELS, ["most", "need", "health"]),
    "",
    `#define GROUND_STEP ${real(GROUND_STEP)}`,
    "",
    "// The largest plan (plan.ts).",
    ...defines("PLAN", PLAN_MOST, Object.keys(PLAN_MOST)),
    "",
    "// From how many lives down the crystal looks a step worse, and how bright its light is then (crystal.ts).",
    `stock const CRYSTAL_STAGES[] = { ${CRYSTAL_STAGES.join(", ")} }`,
    `#define CRYSTAL_STYLE ${CRYSTAL_LIGHT.style}`,
    `stock const CRYSTAL_LIGHT[][] = { ${CRYSTAL_LIGHT.levels.map((level) => `"${level}"`).join(", ")} }`,
    "",
    ...defines("PUDDLE", PUDDLES, Object.keys(PUDDLES)),
    `stock const PUDDLE_COLS[] = { ${PUDDLE_SHAPES.map(([cols]) => cols).join(", ")} }`,
    `stock const PUDDLE_ROWS[] = { ${PUDDLE_SHAPES.map(([, rows]) => rows).join(", ")} }`,
    "",
    "// Supply crates, and how often each thing is in one, of 100 (crates.ts).",
    ...defines("CRATE", CRATES, ["every", "lasts"]),
    `enum { ${Object.keys(PRIZES)
      .map((prize) => `PRIZE_${upper(prize)}`)
      .join(", ")} }`,
    `stock const PRIZE_SHARE[] = { ${Object.values(PRIZES).join(", ")} }`,
    "",
  ].join("\n");
}

if (process.argv[1] === import.meta.filename) writeFileSync(RULES_FILE, pawnRules());
