import { describe, expect, it } from "vitest";
import type { FrontMessage } from "./messages";
import { frontBoard } from "./board";
import { carries, NO_NUMBERS } from "./client";
import { FRONT_MOMENTS, FRONT_PLAYERS, type FrontMoment, isFrontMoment, previewFront } from "./preview";
import {
  alive,
  applyFront,
  carried,
  clockSeconds,
  clockText,
  type Front,
  grenades,
  headcount,
  initialFront,
  MODE_SLOTS,
  playing,
  rounds,
  sideName,
  waiting,
  withDeath,
  withNumbers,
} from "./state";

const { front: played, match } = previewFront("play", 0);
const hear = (front: Front, message: FrontMessage, now = 0) => applyFront(front, message, match, now);

describe("weapons", () => {
  it("show the clip and what is carried beside it", () => {
    expect(rounds(played)).toEqual({ clip: 5, reserve: 72 });
    expect(rounds(withNumbers(played, { ...played.numbers, weapon: 13, clip: -1 }))).toEqual({
      clip: null,
      reserve: 2,
    });
    expect(rounds(withNumbers(played, { ...played.numbers, weapon: 1 }))).toBeNull();
    expect(rounds(initialFront())).toBeNull();
  });

  it("are listed by their places, and the grenades counted once a kind", () => {
    expect(carried(played)).toEqual([5, 3, 1, 13]);
    expect(grenades(played)).toBe(2);
    const live = hear(played, { name: "WeaponList", data: { id: 16, ammo: 9, slot: 3, position: 2, clip: -1 } });
    expect(grenades(withNumbers(live, { ...live.numbers, weaponBits: live.numbers.weaponBits | (1 << 16) }))).toBe(2);
    expect(grenades(withNumbers(played, { ...played.numbers, weaponBits: 1 << 5 }))).toBe(0);
  });

  it("are carried past the 32nd too", () => {
    const numbers = { ...NO_NUMBERS, weaponBits: 1 << 31, weaponBits2: 1 << 4 };
    expect([31, 36].map((id) => carries(numbers, id))).toEqual([true, true]);
    expect([0, 4, 32, 35].some((id) => carries(numbers, id))).toBe(false);
  });
});

describe("a mode of our own", () => {
  const told = (index: number, value: number) => hear(initialFront(), { name: "NosStatus", data: { index, value } });

  it("tells its kill limit, and Objectives has none", () => {
    expect(initialFront().killLimit).toBeNull();
    expect(told(MODE_SLOTS.killLimit, 100).killLimit).toBe(100);
    expect(told(MODE_SLOTS.killLimit, 0).killLimit).toBe(0);
  });

  it("is Realism only where the server says so", () => {
    expect(initialFront().realism).toBe(false);
    expect(told(MODE_SLOTS.realism, 1).realism).toBe(true);
    expect(previewFront("fallen", 0).front.realism).toBe(true);
  });
});

describe("the clocks", () => {
  it("show the round's own time where the map has one, and stand still when it does", () => {
    expect(clockSeconds(played, 0)).toBe(726);
    const runs = hear(played, { name: "TimerStatus", data: { on: true, seconds: 90 } }, 1000);
    expect(clockSeconds(runs, 11_000)).toBe(80);
    expect(clockSeconds(runs, 200_000)).toBe(0);
    expect(clockSeconds(hear(played, { name: "TimerStatus", data: { on: false, seconds: 90 } }), 11_000)).toBe(90);
    expect(clockSeconds(initialFront(), 0)).toBeNull();
    expect([0, 9.2, 60, 726].map(clockText)).toEqual(["0:00", "0:10", "1:00", "12:06"]);
  });

  it("say when the next wave comes, while anyone waits", () => {
    const front = hear(played, { name: "WaveTime", data: { seconds: 7 } }, 1000);
    expect(front.waveAt).toBe(8000);
    expect(hear(front, { name: "WaveTime", data: { seconds: 0 } }).waveAt).toBeNull();
  });
});

describe("a round", () => {
  const round = (front: Front, state: number, now: number) => hear(front, { name: "RoundState", data: { state } }, now);

  it("names its winner, how long it took and who did most in it alone", () => {
    let front = round(round(played, 0, 0), 1, 1000);
    front = hear(front, { name: "ObjScore", data: { player: 3, flags: 4 } });
    front = round(front, 4, 61_000);
    // Rook has more flags in all, but Kowalski took both of this round's.
    expect(front.won).toEqual({
      side: 2,
      at: 61_000,
      took: 60_000,
      best: { flags: { player: 3, count: 2 }, kills: null },
    });
    expect(round(front, 0, 70_000).won).toBeNull();
  });

  it("can be a draw, or one we saw only the end of", () => {
    expect(round(played, 5, 5000).won).toMatchObject({ side: null, took: null });
    expect(round(played, 9, 5000)).toBe(played);
  });
});

describe("the sides", () => {
  it("count who waits, who plays a class, and all", () => {
    expect([1, 2].map((side) => waiting(played, side))).toEqual([1, 1]);
    expect(playing(played, 1, 1)).toBe(2);
    expect([1, 2, 3].map((side) => headcount(played, side))).toEqual([4, 4, 1]);
  });

  it("fight by the rules the server says", () => {
    expect(hear(played, { name: "GameRules", data: { allies: 4, axis: 2 } })).toMatchObject({
      british: true,
      waves: { 1: false, 2: true },
    });
  });

  it("have the shared screens' names", () => {
    expect([1, 2, 3, 0, undefined].map(sideName)).toEqual(["T", "CT", "SPECTATOR", "UNASSIGNED", "UNASSIGNED"]);
  });

  it("are on the scoreboard, the most flags first", () => {
    const { teams, spectators } = frontBoard(FRONT_PLAYERS, match, played);
    expect(teams.map(({ name, score }) => [name, score])).toEqual([
      ["Allies", 84],
      ["Axis", 71],
    ]);
    expect(teams[0]!.rows.map(({ name, flags, soldier }) => [name, flags, soldier !== ""])).toEqual([
      ["Miller", 4, true],
      ["Rook", 3, true],
      ["Kowalski", 2, true],
      ["Reyes", 0, true],
    ]);
    expect(spectators.map(({ name }) => name)).toEqual(["Watcher"]);
    expect(frontBoard(FRONT_PLAYERS, match, { ...played, british: true }).teams[0]!.name).toBe("British");
  });
});

describe("being alive", () => {
  it("is having health, a side and a body", () => {
    expect(alive(match, played)).toBe(true);
    for (const change of [{ observing: 4 }, { deadFlag: 2 }, { team: 3 }])
      expect(alive(match, withNumbers(played, { ...played.numbers, ...change }))).toBe(false);
    expect(alive({ ...match, hud: { ...match.hud, health: 0 } }, played)).toBe(false);
  });
});

describe("what changes nothing", () => {
  it("keeps the same objects, so nothing is drawn again", () => {
    expect(withNumbers(played, { ...played.numbers })).toBe(played);
    expect(withDeath(match, { killer: 1, victim: 0, weapon: 5 }, 0)).toBe(match);
    expect(hear(played, { name: "PStatus", data: { player: 40, status: 1 } })).toBe(played);
    expect(hear(played, { name: "SetObj", data: { point: 99, owner: 1 } })).toBe(played);
  });
});

it("has a preview of every moment", () => {
  for (const moment of Object.keys(FRONT_MOMENTS) as FrontMoment[]) {
    const { front, match: state } = previewFront(moment, 1_000_000);
    expect(front.points, moment).toHaveLength(moment === "deathmatch" ? 0 : 5);
    expect(state.chat, moment).toHaveLength(2);
  }
  expect(previewFront("dead", 0).front.killer).toMatchObject({ metres: 41, health: 22 });
  expect(previewFront("won", 1_000_000).front.won?.took).toBe(494_000);
  expect(isFrontMoment("play")).toBe(true);
  expect(isFrontMoment("toString")).toBe(false);
});
