import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BOARD_MS, FLOOD_MS, HUD_COMMANDS, NAMES_MS, openHud } from "./link";
import { numbers, SCORES } from "./preview";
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
  return { hooks, hud, map, take, snap: () => hooks.onSnap(numbers()) };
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
