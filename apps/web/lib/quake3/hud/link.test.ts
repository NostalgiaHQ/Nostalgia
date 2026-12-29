import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BOARD_MS, FLOOD_MS, HUD_COMMANDS, NAMES_MS, openHud } from "./link";
import { numbers, type Numbers, SCORES } from "./preview";
import { CONFIG } from "./servertext";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function start(type = 0, on = true) {
  const ran: string[] = [];
  const { hooks, ...hud } = openHud((...commands) => void ran.push(...commands), on);
  const map = () => {
    hooks.onConfig(CONFIG.reset, "");
    hooks.onConfig(CONFIG.rules, `\\g_gametype\\${type}\\timelimit\\15`);
    hooks.onConfig(CONFIG.first, "13");
    hooks.onConfig(CONFIG.second, "12");
    for (const [i, name] of ["You", "Visor", "Sarge", "Daemia", "Krusade"].entries())
      hooks.onConfig(CONFIG.players + i, `\\n\\${name}\\t\\0`);
  };
  map();
  const take = () => ran.splice(0);
  return { hooks, hud, map, take, snap: (given: Numbers = {}) => hooks.onSnap(numbers(given)) };
}

describe("whose HUD shows", () => {
  it("is ours once a Free for All match is on, and still after its map changes", () => {
    const { snap, take, map } = start();
    expect(take()).toEqual([]);
    snap();
    expect(take()).toEqual([...HUD_COMMANDS.ours, "cmd score"]);
    map();
    snap();
    expect(take()).not.toContain(HUD_COMMANDS.ours[0]);
  });

  it("is the game's in the other modes, and with an engine whose numbers are new to the page", () => {
    const { snap, take, hooks } = start(4);
    snap();
    expect(take()).toEqual([]);
    const values = numbers();
    values[0] = 9;
    hooks.onSnap(values);
    expect(take()).toEqual([]);
  });

  it("is the player's to choose, during a match too", () => {
    const { snap, take, hud } = start(0, false);
    snap();
    expect(take()).toEqual([]);
    hud.show(true);
    expect(take()).toEqual([...HUD_COMMANDS.ours]);
    hud.show(false);
    expect(take()).toEqual([...HUD_COMMANDS.games]);
  });
});

describe("the scores", () => {
  it("are asked for until the leader has a name, and not again", () => {
    const { snap, take, hooks } = start();
    snap();
    take();
    snap();
    expect(take()).toEqual([]);
    vi.advanceTimersByTime(NAMES_MS);
    snap();
    expect(take()).toEqual(["cmd score"]);
    hooks.onServerCommand(SCORES);
    vi.advanceTimersByTime(NAMES_MS);
    snap();
    expect(take()).toEqual([]);
  });

  it("stay fresh while the scoreboard is open", () => {
    const { snap, take, hooks, hud } = start();
    snap();
    hooks.onServerCommand(SCORES);
    vi.advanceTimersByTime(BOARD_MS);
    take();
    hud.board(true);
    expect(take()).toEqual(["cmd score"]);
    vi.advanceTimersByTime(BOARD_MS);
    snap();
    expect(take()).toEqual(["cmd score"]);
    hud.board(false);
    vi.advanceTimersByTime(BOARD_MS);
    snap();
    expect(take()).toEqual([]);
  });
});

it("holds a line of chat until the server takes another command", () => {
  const { snap, take, hud } = start();
  snap();
  take();
  hud.say('say "gg"');
  expect(take()).toEqual([]);
  vi.advanceTimersByTime(FLOOD_MS);
  expect(take()).toEqual(['say "gg"']);
  hud.say('say "again"');
  expect(take()).toEqual(['say "again"']);
});

describe("a player who joins a match between teams", () => {
  const TO_A_TEAM = "cmd team auto";

  it("goes to a team once when the server leaves them watching, whichever HUD the mode has", () => {
    for (const type of [3, 4]) {
      const { snap, take, map } = start(type);
      snap({ team: 3 });
      expect(take(), `mode ${type}`).toContain(TO_A_TEAM);
      // Watching later is their own choice, on the next map too.
      snap({ team: 3 });
      map();
      snap({ team: 3 });
      expect(take()).not.toContain(TO_A_TEAM);
    }
  });

  it("stays where the server put them, and watches a full Free for All", () => {
    const team = start(3);
    team.snap({ team: 1 });
    team.snap({ team: 3 });
    expect(team.take()).not.toContain(TO_A_TEAM);
    const free = start(0);
    free.snap({ team: 3 });
    expect(free.take()).not.toContain(TO_A_TEAM);
  });

  it("has the server tell how the team is doing while our HUD shows, and no longer than that", () => {
    const { snap, take, hud } = start(3);
    snap({ team: 1 });
    expect(take()).toEqual([...HUD_COMMANDS.ours]);
    expect(HUD_COMMANDS.ours).toContain("set cg_drawTeamOverlay 1");
    hud.show(false);
    expect(take()).toContain("set cg_drawTeamOverlay 0");
  });
});
