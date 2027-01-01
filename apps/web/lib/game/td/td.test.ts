import { CELL, RULE_SETS } from "@nostalgia/protocol/towerDefence";
import { describe, expect, it } from "vitest";
import { radarRim } from "../match/radar";
import { apply, initialState } from "../match/state";
import { creatureAt, readTdLine, type Td, TD_LINES } from "./feed";
import { tdMarks } from "./radarMarks";

/** As the plugin writes them: letters from "#" up, 90 of them. */
const one = (value: number) => String.fromCharCode(35 + value);
const two = (value: number) => one(Math.floor(value / 90)) + one(value % 90);

/** A map whose north-west corner is 1,216 units west and 1,184 north of its middle. */
const MATCH = [
  one(2) + one(4) + one(7) + one(18),
  two(100) + two(400),
  two(2300) + two(1900),
  two(-1216 + 4000) + two(1184 + 4000),
].join("");
const creature = (slot: number, kind: number, state: number, east: number, south: number) =>
  one(slot) + one(kind) + one(state) + two(east) + two(south);
const turret = (col: number, row: number, kind: number, level: number) =>
  one(col) + one(row) + one((kind % 3) * 2 + (kind >= 3 ? 1 : 0)) + one(level);

const started = (): Td => readTdLine(null, TD_LINES.match, MATCH, 0);

describe("Tower Defence's lines from the server", () => {
  it("reads the match and where the portal and the crystal are", () => {
    expect(started()).toMatchObject({
      phase: "fight",
      wave: 47,
      lives: 18,
      corner: { x: -1216, y: 1184 },
      portal: { x: -1116, y: 784 },
      crystal: { x: 1084, y: -716 },
    });
  });

  it("puts turrets sent in parts together, and starts afresh with the first part", () => {
    let td = readTdLine(started(), TD_LINES.turrets, one(0) + turret(5, 6, 0, 1) + turret(7, 8, 5, 10), 0);
    td = readTdLine(td, TD_LINES.turrets, one(1) + turret(9, 9, 1, 3), 0);
    expect(td.turrets).toEqual([
      { kind: "gun", level: 1, col: 5, row: 6, mine: false },
      { kind: "frost", level: 10, col: 7, row: 8, mine: true },
      { kind: "cannon", level: 3, col: 9, row: 9, mine: false },
    ]);
    expect(readTdLine(td, TD_LINES.turrets, one(0), 0).turrets).toEqual([]);
  });

  it("glides a creature to where it is now, but not to where another one in its slot came in", () => {
    let td = readTdLine(started(), TD_LINES.creatures, creature(3, 7, 29, 100, 400), 1000);
    expect(td.creatures[3]).toMatchObject({ kind: "grunt", powers: 2, health: 9 });
    td = readTdLine(td, TD_LINES.creatures, creature(3, 7, 29, 130, 400), 1200);
    expect(creatureAt(td.creatures[3]!, 1300)).toEqual({ x: -1101, y: 784 });
    expect(creatureAt(td.creatures[3]!, 9000)).toEqual({ x: -1086, y: 784 });
    td = readTdLine(td, TD_LINES.creatures, creature(3, 7, 9, 2000, 400), 1400);
    expect(creatureAt(td.creatures[3]!, 1400)).toEqual({ x: 784, y: 784 });
    expect(readTdLine(td, TD_LINES.creatures, "", 1600).creatures).toEqual({});
  });

  it("reads what is ours, and adds up what we earn while it keeps coming", () => {
    const me = (seconds: number, flags: number, experience: number) =>
      one(seconds) + one(flags) + one(0) + two(experience) + one(1) + one(3);
    let td = readTdLine({ ...started(), phase: "build" }, TD_LINES.me, me(20, 2, 100), 1000);
    expect(td.me).toEqual({
      endsAt: 21_000,
      ready: false,
      tool: true,
      stuck: false,
      experience: 100,
      readyCount: 1,
      players: 3,
    });
    expect(readTdLine(td, TD_LINES.me, me(20, 6, 100), 1000).me).toMatchObject({ tool: true, stuck: true });
    expect(td.gain).toBeNull();
    // A second counted a little late leaves the clock where it was.
    td = readTdLine(td, TD_LINES.me, me(19, 3, 130), 2400);
    expect(td.me).toMatchObject({ endsAt: 21_000, ready: true });
    expect(td.gain).toMatchObject({ amount: 30, at: 2400 });
    td = readTdLine(td, TD_LINES.me, me(18, 3, 150), 3000);
    expect(td.gain).toMatchObject({ amount: 50, at: 3000 });
    td = readTdLine({ ...td, phase: "fight" }, TD_LINES.me, me(0, 0, 160), 60_000);
    expect(td.gain).toMatchObject({ amount: 10 });
    expect(td.me.endsAt).toBeNull();
  });

  it("puts the floor plan together from its parts, and reads the puddles", () => {
    const run = (count: number, what: number) => one(count) + one(what);
    const first = one(0) + one(4) + one(0) + run(5, 0) + run(1, 1) + run(1, 2);
    let td = readTdLine(started(), TD_LINES.plan, first, 0);
    td = readTdLine(td, TD_LINES.plan, one(1) + run(2, 0) + run(2, 2) + run(1, 0), 0);
    expect(td.plan).toEqual({ cols: 4, rows: 3, squares: [0, 0, 0, 0, 0, 1, 2, 0, 0, 2, 2, 0] });
    expect(td.rules).toBe(RULE_SETS.usual);
    const places = one(0) + one(4) + one(1) + run(1, 3) + run(3, 4);
    expect(readTdLine(td, TD_LINES.plan, places, 0)).toMatchObject({
      rules: RULE_SETS.places,
      plan: { squares: [3, 4, 4, 4] },
    });
    td = readTdLine(td, TD_LINES.puddles, one(0) + one(5) + one(6), 0);
    expect(td.puddles).toEqual([{ shape: 0, cell: [5, 6] }]);
  });

  it("is no status line for the HUD to show", () => {
    const before = initialState();
    const state = apply(before, { name: "StatusText", data: { line: TD_LINES.match, text: MATCH } }, 0);
    expect(state.td?.wave).toBe(47);
    expect(state.status).toBe(before.status);
  });
});

describe("Tower Defence on the radar", () => {
  const view = { x: -1116, y: 784, z: 37, yaw: 90, pitch: 0 };
  const rim = radarRim("round", 140, 6);
  const marks = (td: Td) => tdMarks(td, view as never, 140, rim, 9000);

  it("shows turrets in reach where they stand, and leaves far ones out", () => {
    // Two squares north of the player, and one at the other end of the map.
    const near = turret(1, 4, 0, 1);
    const td = readTdLine(started(), TD_LINES.turrets, one(0) + near + turret(36, 30, 0, 1), 0);
    const turrets = marks(td).filter(({ shape }) => shape === "turret");
    expect(turrets).toHaveLength(1);
    expect(turrets[0]!.y).toBeLessThan(0);
    expect(turrets[0]!.size * 2).toBeLessThanOrEqual((CELL * 63) / 1230);
  });

  it("keeps creatures and the crystal on the rim when they are out of reach", () => {
    const td = readTdLine(
      started(),
      TD_LINES.creatures,
      creature(0, 5, 9, 2300, 1900) + creature(1, 0, 9, 110, 380),
      0,
    );
    const shown = marks(td);
    const [boss, chicken] = shown.filter(({ shape }) => shape === "creature");
    expect(Math.hypot(boss!.x, boss!.y)).toBeCloseTo(70 - 6 * 1.4);
    expect(boss!.size).toBeGreaterThan(chicken!.size);
    expect(shown.map(({ shape }) => shape)).toEqual(["portal", "crystal", "creature", "creature"]);
  });
});
