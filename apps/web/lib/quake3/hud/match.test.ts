import { describe, expect, it } from "vitest";
import { causeOf, itemOf, ownDeath, placeName, plainText, withWhat } from "./names";
import { type HudState, ownHud, rivalOf, wantsScores, withCommand, withConfig, withDeath, withSnap } from "./match";
import { ARENA_MOMENTS, type ArenaMoment, match, numbers, type Numbers, previewArena, SCORES } from "./preview";
import { CONFIG, isWritten, readChat, readPlayer, readScores, words } from "./servertext";
import { readSnap } from "./snap";

const NOW = 1_000_000;
const LATER = 15 * 60_000 - 402_000 + 25;
const snap = (state: HudState, given: Numbers, now = NOW) =>
  withSnap(state, readSnap(numbers({ time: LATER, ...given }))!, now);

describe("the engine's numbers", () => {
  it("are left alone in a layout this page doesn't know", () => {
    const values = numbers();
    expect(readSnap(values)).not.toBeNull();
    expect(readSnap(values.subarray(0, 40))).toBeNull();
    values[0] = 2;
    expect(readSnap(values)).toBeNull();
  });

  it("give what the player has", () => {
    const state = match(NOW);
    expect(state).toMatchObject({ health: 125, armour: 75, weapon: "rocket", score: 12, place: 2, tied: false });
    expect(state.carried).toEqual([
      { weapon: "gauntlet", ammo: -1 },
      { weapon: "machinegun", ammo: 88 },
      { weapon: "shotgun", ammo: 12 },
      { weapon: "rocket", ammo: 18 },
      { weapon: "railgun", ammo: 9 },
    ]);
    expect(state.clock).toBe(402);
  });

  it("keep a part that didn't change, so that nothing draws again for it", () => {
    const state = match(NOW);
    const next = snap(state, {});
    expect(next.carried).toBe(state.carried);
    expect(next.powerups).toBe(state.powerups);
    expect(snap(state, { ammo: { 5: 17 } }).carried).not.toBe(state.carried);
  });

  it("count a power-up down, and leave out one that has run out", () => {
    const state = match(NOW);
    expect(snap(state, { quad: LATER + 13_100 }).powerups).toEqual([{ kind: "quad", seconds: 14 }]);
    expect(snap(state, { quad: LATER - 1 }).powerups).toEqual([]);
  });

  it("read a shared place", () => {
    expect(snap(match(NOW), { rank: 0x4000 })).toMatchObject({ place: 1, tied: true });
  });
});

describe("deaths", () => {
  it("make a card of the player's own frag, with the place and medal of the same snapshot", () => {
    const state = snap(withDeath(match(NOW), 6, 2, 0, NOW), { score: 13, rank: 0, excellent: 3 });
    expect(state.card).toMatchObject({ victim: "Sarge", medal: "excellent", place: 1, score: 13 });
    expect(state.kills.at(-1)).toMatchObject({ killer: 0, victim: 2, cause: "rocket" });
    // The next snapshot has nothing new.
    expect(snap(state, { score: 13, rank: 0, excellent: 3 }).card).toBe(state.card);
  });

  it("make a card of a medal alone", () => {
    expect(snap(match(NOW), { impressive: 2 }).card).toMatchObject({ victim: null, medal: "impressive" });
  });

  it("are nobody's frag when the map or the player did it", () => {
    const fell = withDeath(match(NOW), 16, 4, 1022, NOW);
    expect(fell.kills.at(-1)).toMatchObject({ killer: null, cause: "lava" });
    expect(fell.rows.find((row) => row.client === 4)?.score).toBe(2);
    const own = snap(withDeath(match(NOW), 7, 0, 0, NOW), { move: 3, health: -5 });
    expect(own).toMatchObject({ phase: "dead", health: 0, card: null, death: { killer: null, own: true } });
  });

  it("say who fragged the player until they are back", () => {
    const dead = snap(withDeath(match(NOW), 10, 0, 2, NOW), { move: 3, health: -20 });
    expect(dead).toMatchObject({ phase: "dead", death: { killer: 2, cause: "railgun" } });
    expect(snap(dead, {})).toMatchObject({ phase: "playing", death: null });
  });

  it("don't count what someone the player follows did", () => {
    const watching = snap(match(NOW), { client: 2, flags: 4096, excellent: 0 });
    expect(watching).toMatchObject({ phase: "watching", follows: 2 });
    expect(snap(watching, { client: 2, flags: 4096, excellent: 1 }).card).toBeNull();
  });
});

describe("pickups", () => {
  it("name what was picked up, and count the same again", () => {
    let state = snap(match(NOW), { pickups: [2] });
    expect(state.pickup).toMatchObject({ item: { name: "Armour" }, count: 1 });
    state = snap(state, { pickups: [2, 1] });
    state = snap(state, { pickups: [2, 1, 1] }, NOW + 100);
    expect(state.pickup).toMatchObject({ item: { name: "Armour shard" }, count: 2 });
    expect(snap(state, { pickups: [2, 1, 1] }, NOW + 200).pickup).toBe(state.pickup);
  });

  it("say nothing of those before the player joined", () => {
    const joined = withConfig(match(NOW), CONFIG.reset, "");
    expect(snap(joined, { pickups: [2, 3] }).pickup).toBeNull();
  });
});

describe("the race", () => {
  it("is with the leader, or with the next one when the player leads", () => {
    const state = match(NOW);
    expect(rivalOf(state)).toEqual({ client: 1, score: 13 });
    const leads = withConfig(withConfig(state, CONFIG.first, "14"), CONFIG.second, "13");
    expect(rivalOf(snap(leads, { score: 14, rank: 0 }))).toEqual({ client: 1, score: 13 });
  });

  it("names the one the player is level with", () => {
    const state = withConfig(withDeath(match(NOW), 6, 3, 0, NOW), CONFIG.second, "13");
    expect(rivalOf(snap(state, { score: 13, rank: 0x4000 }))).toEqual({ client: 1, score: 13 });
  });

  it("follows the kills, and asks for the names only when they no longer fit", () => {
    let state = withDeath(match(NOW), 6, 3, 2, NOW);
    state = withDeath(state, 6, 3, 2, NOW);
    state = withDeath(state, 6, 3, 2, NOW);
    state = withConfig(state, CONFIG.first, "14");
    expect(rivalOf(state)).toEqual({ client: 2, score: 14 });
    expect(wantsScores(state)).toBe(false);
    state = withConfig(state, CONFIG.first, "20");
    expect(rivalOf(state)).toEqual({ client: null, score: 20 });
    expect(wantsScores(state)).toBe(true);
  });

  it("has nobody in it when the player is alone", () => {
    const alone = withConfig(withConfig(match(NOW), CONFIG.first, "0"), CONFIG.second, "-9999");
    expect(rivalOf(snap(alone, { score: 0, rank: 0 }))).toBeNull();
    expect(wantsScores(snap(alone, { score: 0, rank: 0 }))).toBe(false);
  });
});

describe("the server's lines", () => {
  it("are read word by word, with quoted ones whole", () => {
    expect(words('cp "You are\nin" 2 ""')).toEqual(["cp", "You are\nin", "2", ""]);
  });

  it("give chat with its name, which nobody can put on in the text", () => {
    expect(readChat("^1Sar^7ge^7\u0019: ^2gg: ^3all")).toEqual({ name: "Sarge", text: "gg: all" });
    expect(readChat("\u0019[Visor^7\u0019]\u0019: ^6psst")).toEqual({ name: "Visor", text: "psst" });
    expect(readChat("Visor: hello")).toEqual({ name: null, text: "Visor: hello" });
  });

  it("tell what players and the host write from the game's own lines", () => {
    expect(isWritten(readChat("Visor^7\u0019: gg :)"))).toBe(true);
    expect(isWritten(readChat("console: welcome :)"))).toBe(true);
    expect(isWritten(readChat("Visor entered the game"))).toBe(false);
  });

  it("give the scores, and stop where the server cut them", () => {
    const [, ...args] = words(SCORES);
    const rows = readScores(args);
    expect(rows).toHaveLength(5);
    expect(rows[1]).toEqual({
      client: 0,
      score: 12,
      ping: 24,
      minutes: 9,
      accuracy: 41,
      medals: { impressive: 1, excellent: 2, humiliation: 0, defence: 0, assist: 0, capture: 0 },
      flag: null,
    });
    expect(readScores(args.slice(0, 20))).toHaveLength(1);
  });

  it("show a message in the middle, and one who left in the chat, but no deaths again", () => {
    let state = withCommand(match(NOW), 'cp "Krusade^7 joined the battle.\n"', NOW);
    expect(state.notice?.text).toBe("Krusade joined the battle.");
    state = withCommand(state, 'print "Krusade^7 disconnected\n"', NOW);
    state = withCommand(state, 'print "Sarge^7 was railed by Visor^7\n"', NOW);
    expect(state.chat.map(({ text }) => text)).toEqual(["Krusade disconnected"]);
  });

  it("start over with a restart, and forget everything but the chat with a new map", () => {
    const state = withCommand(previewArena("play", NOW), "map_restart", NOW);
    expect(state).toMatchObject({ kills: [], rows: [], rules: { map: "q3dm17" } });
    const next = withConfig(state, CONFIG.reset, "");
    expect(next).toMatchObject({ live: false, rules: null, kills: [] });
    expect(next.chat).toHaveLength(2);
  });

  it("read a vote, and its end", () => {
    const state = previewArena("vote", NOW);
    expect(state.vote).toEqual({ text: "map q3dm7", yes: 2, no: 1 });
    expect(withConfig(state, CONFIG.voteEnds, "").vote).toBeNull();
  });

  it("read players, and one who left", () => {
    expect(readPlayer("\\n\\^2Ace\\t\\3\\model\\visor\\hmodel\\Sarge/Krusade\\w\\3\\l\\1")).toEqual({
      name: "Ace",
      head: "sarge/krusade",
      spectator: true,
      side: null,
      wins: 3,
      losses: 1,
    });
    expect(withConfig(match(NOW), CONFIG.players + 1, "").players.has(1)).toBe(false);
  });
});

describe("the clock", () => {
  it("stops with the match", () => {
    const over = snap(match(NOW), { move: 5 });
    const later = snap(over, { move: 5, time: LATER + 20_000 });
    expect(later).toMatchObject({ clock: over.clock, played: over.played });
    expect(snap(later, { time: LATER + 20_000 }).clock).toBe(over.clock! - 20);
  });

  const rules = (minutes: number) => `\\g_gametype\\0\\timelimit\\${minutes}`;
  it("counts up without a time limit", () => {
    expect(snap(withConfig(match(NOW), CONFIG.rules, rules(0)), { time: 61_500 }).clock).toBe(61);
  });
  it("counts to the start of a match, or says it waits", () => {
    expect(snap(withConfig(match(NOW), CONFIG.warmup, String(LATER + 4200)), {}).warmup).toBe(5);
    expect(snap(withConfig(match(NOW), CONFIG.warmup, "-1"), {}).warmup).toBe(-1);
  });
});

it("is for the modes a server of ours can run, not the mission pack's", () => {
  expect(ownHud(match(NOW))).toBe(true);
  expect(ownHud(withConfig(match(NOW), CONFIG.rules, "\\g_gametype\\5"))).toBe(false);
});

it.each(Object.keys(ARENA_MOMENTS) as ArenaMoment[])("previews %s", (moment) => {
  const phase = { dead: "dead", over: "over", watch: "watching" }[moment as string] ?? "playing";
  expect(previewArena(moment, NOW).phase).toBe(phase);
});

describe("names", () => {
  it("follow the game's own lists", () => {
    expect([1, 7, 10, 13, 18, 22].map(causeOf)).toEqual(["shotgun", "rocket", "railgun", "bfg", "telefrag", "skull"]);
    expect([7, 12, 23, 27, 28, 33].map((index) => itemOf(index)?.name)).toEqual([
      "Mega health",
      "Rocket launcher",
      "Rockets",
      "Medkit",
      "Quad damage",
      "Flight",
    ]);
    expect(itemOf(99)).toBeNull();
  });
  it("read well", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(placeName).join(" ")).toBe("1st 2nd 3rd 4th 11th 12th 13th 21st 22nd");
    expect(plainText("^1Red^7 one\u0019")).toBe("Red one");
    expect(withWhat("bfg")).toBe("with the BFG");
    expect(withWhat("skull")).toBeNull();
    expect(ownDeath("rocket", true)).toBe("You fragged yourself");
    expect(ownDeath("fall", false)).toBe("You fell too far");
  });
});
