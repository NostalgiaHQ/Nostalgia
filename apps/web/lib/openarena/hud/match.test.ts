import { describe, expect, it } from "vitest";
import { numbers, type Numbers } from "../../quake3/hud/preview";
import { CONFIG } from "../../quake3/hud/servertext";
import { readSnap } from "../../quake3/hud/snap";
import { causeOf, itemOf, weaponOf } from "../../quake3/hud/names";
import { type ArenaState, BACK_MS, GAME, isBot, modeOf, OPENARENA, roundNumber } from "./match";

const NOW = 1_000_000;
const RED = 1;
const BLUE = 2;
/** You and Liz on blue, Tony and Penguin on red. */
function start(type: number = GAME.elimination): ArenaState {
  let state = OPENARENA.initial();
  const config = (index: number, text: string) => (state = OPENARENA.config(state, index, text));
  config(CONFIG.rules, `\\g_gametype\\${type}\\capturelimit\\8\\timelimit\\20\\elimination_roundtime\\90`);
  config(CONFIG.first, "3");
  config(CONFIG.second, "4");
  config(CONFIG.started, "0");
  [
    ["You", BLUE],
    ["Tony", RED],
    ["Liz", BLUE],
    ["Penguin", RED],
  ].forEach(([name, side], i) =>
    config(CONFIG.players + i, `\\n\\${name}\\t\\${side}\\hmodel\\liz${i > 1 ? "\\skill\\4" : ""}`),
  );
  return state;
}
const snap = (state: ArenaState, time: number, given: Numbers = {}) =>
  OPENARENA.snap(state, readSnap(numbers({ time, team: BLUE, ...given }))!, NOW);
const say = (state: ArenaState, line: string) => OPENARENA.command(state, line, NOW);
/** A round that starts at 100 s. */
const STARTS = 100_000;
const under = (time = STARTS + 10_000) => snap(say(start(), `elimination 3 4 ${STARTS}`), time);
const row = (client: number, score: number, out: number) => `${client} ${score} 30 5 0 0 41 1 2 0 0 0 0 0 ${out}`;

describe("OpenArena's lists", () => {
  it("go on where Quake III Arena's end", () => {
    expect([10, 11, 12, 13].map(weaponOf)).toEqual(["hook", "nailgun", "mines", "chaingun"]);
    expect([23, 24, 25, 28].map(causeOf)).toEqual(["nailgun", "chaingun", "mines", "hook"]);
    expect([39, 40, 41, 49, 50, 51].map((index) => itemOf(index)?.kind)).toEqual([
      "nailgun",
      "mines",
      "chaingun",
      "nailgun",
      "mines",
      "chaingun",
    ]);
    expect([34, 35, 46].map(itemOf)).toEqual([null, null, null]);
  });

  it("have 15 numbers a player in the scores, after when the round starts", () => {
    const state = say(snap(start(GAME.team), 5000), `scores 2 3 4 0 ${row(1, 9, 0)} ${row(0, 7, 0)}`);
    expect(state.rows.map(({ client, score, accuracy }) => [client, score, accuracy])).toEqual([
      [1, 9, 41],
      [0, 7, 41],
    ]);
    expect(state.round).toBeNull();
  });

  it("name every mode", () => {
    expect([0, 1, 3, 4, 8].map((type) => modeOf(start(type).rules))).toEqual([
      "oaffa",
      "oaduel",
      "oatdm",
      "oactf",
      "oaelim",
    ]);
  });

  it("say which players are the server's own", () => {
    expect([0, 1, 2, 3].map((client) => isBot(start(), client))).toEqual([false, false, true, true]);
  });
});

describe("whose HUD shows", () => {
  it("is ours in the five modes a server of ours can run, once a match is on", () => {
    expect(OPENARENA.ours(start())).toBe(false);
    const ours = [0, 1, 3, 4, 8, 5, 9, 12].map((type) => OPENARENA.ours(snap(start(type), 1000)));
    expect(ours).toEqual([true, true, true, true, true, false, false, false]);
  });
});

describe("a round of Elimination", () => {
  it("counts down once everyone is back on the map, with the clock still full", () => {
    const told = say(start(), `elimination 3 4 ${STARTS}`);
    expect(snap(told, STARTS - BACK_MS - 25).round?.counts).toBeNull();
    const counting = snap(told, STARTS - 2400);
    expect(counting.round?.counts).toBe(3);
    expect(counting.clock).toBe(90);
    expect(snap(counting, STARTS).round?.counts).toBeNull();
  });

  it("has its own clock", () => {
    expect(under().clock).toBe(80);
    expect(under(STARTS + 95_000).clock).toBe(0);
  });

  it("is numbered by the rounds won before it", () => {
    expect(roundNumber(under())).toBe(8);
  });

  it("puts out who dies in it, and nobody before it", () => {
    const dies = (state: ArenaState) => OPENARENA.death(state, 6, 1, 0, NOW);
    expect([...dies(under()).round!.out]).toEqual([1]);
    expect(dies(under(STARTS - 1000)).round!.out.size).toBe(0);
  });

  it("believes the server's list of who is out", () => {
    const state = say(under(), `scores 3 3 4 ${STARTS} ${row(1, 9, 1)} ${row(0, 7, 0)} ${row(2, 1, 1)}`);
    expect([...state.round!.out]).toEqual([1, 2]);
  });

  it("asks for that list once each time a round is told", () => {
    const told = under();
    expect(OPENARENA.wantsScores(told)).toBe(true);
    const known = say(told, `scores 1 3 4 ${STARTS} ${row(0, 7, 0)}`);
    expect(OPENARENA.wantsScores(known)).toBe(false);
    expect(OPENARENA.wantsScores(say(known, `elimination 3 5 ${STARTS + 60_000}`))).toBe(true);
  });

  it("brings everyone back for the next", () => {
    const died = OPENARENA.death(under(), 6, 1, 0, NOW);
    const next = say(died, `elimination 3 5 ${STARTS + 60_000}`);
    // Two seconds go by before the server puts them back.
    expect(snap(next, STARTS + 54_000).round!.out.size).toBe(1);
    expect(snap(next, STARTS + 56_000).round!.out.size).toBe(0);
  });

  it.each([
    ["Red Team eliminated!", "blue", "Red is out"],
    ["Blue Team eliminated!", "red", "Blue is out"],
    ["Red team has most survivers!", "red", "More players left"],
    ["Blue team has more health left!", "blue", "More health left"],
  ])("ends as the server says: %s", (line, side, how) => {
    const ended = say(under(), `print "${line}\n"`);
    expect(ended.round!.ended).toMatchObject({ side, how });
    // It shows until the next one counts down.
    const next = say(ended, `elimination 3 5 ${STARTS + 60_000}`);
    expect(snap(next, STARTS + 54_000).round!.ended).not.toBeNull();
    expect(snap(next, STARTS + 56_000).round!.ended).toBeNull();
  });

  it("is a draw when the time ends it and nothing more is said", () => {
    const time = say(under(), 'print "No teams eliminated.\n"');
    expect(time.round!.ended).toMatchObject({ side: null });
    expect(say(time, 'print "Red team has most survivers!\n"').round!.ended).toMatchObject({ side: "red" });
  });

  it("lets one who is out watch, not wait for a click", () => {
    expect(snap(under(), STARTS + 12_000, { move: 2, health: 0 }).phase).toBe("watching");
    expect(snap(under(), STARTS + 12_000, { move: 3, health: 0 }).phase).toBe("dead");
  });

  it("goes with the map, and the other modes have none", () => {
    expect(OPENARENA.config(under(), CONFIG.reset, "").round).toBeNull();
    expect(say(start(GAME.team), `elimination 0 0 ${STARTS}`).round).toBeNull();
  });

  it("keeps the same round while nothing in it changes, so that nothing draws again for it", () => {
    const state = under();
    expect(snap(state, STARTS + 10_025).round).toBe(state.round);
  });
});
