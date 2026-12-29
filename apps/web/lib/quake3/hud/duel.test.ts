import { describe, expect, it } from "vitest";
import { duelOf, matchLine, queueOf, recordOf, standingOf, suddenDeath, turnOf } from "./duel";
import { duel, DUEL_MOMENTS, type DuelMoment, previewDuel } from "./duelPreview";
import { type HudState, ownHud, wantsScores, withCommand, withConfig, withDeath, withSnap } from "./match";
import { numbers, type Numbers } from "./preview";
import { CONFIG } from "./servertext";
import { readSnap } from "./snap";

const NOW = 1_000_000;
const MINUTE = 60_000;
const snap = (state: HudState, given: Numbers) =>
  withSnap(state, readSnap(numbers({ score: 7, rank: 0, ...given }))!, NOW);
const side = (client: number, score: number) => ({ client, score });

describe("who faces whom", () => {
  it("is the player and their opponent, by the server's two best scores", () => {
    const state = duel(NOW);
    expect(ownHud(state)).toBe(true);
    expect(duelOf(state)).toEqual({ left: side(0, 7), right: side(1, 5) });
  });

  it("takes the leader's score for the opponent when the player is behind", () => {
    const state = snap(withConfig(duel(NOW), CONFIG.first, "9"), { time: 4 * MINUTE, rank: 1 });
    expect(duelOf(state)).toEqual({ left: side(0, 7), right: side(1, 9) });
  });

  it("is nobody while the player waits for an opponent", () => {
    expect(duelOf(previewDuel("wait", NOW))).toEqual({ left: side(0, 0), right: null });
  });

  it("has the watched player at the left", () => {
    expect(duelOf(previewDuel("watch", NOW))).toEqual({ left: side(1, 8), right: side(4, 9) });
  });

  it("has the leader at the left for one who watches nobody", () => {
    const state = snap(previewDuel("watch", NOW), { time: 8 * MINUTE, team: 3, move: 2 });
    expect(state.follows).toBeNull();
    expect(duelOf(state)).toEqual({ left: side(4, 9), right: side(1, 8) });
  });
});

describe("the match line", () => {
  it("has every frag where it happened, with whose it was", () => {
    const state = duel(NOW);
    const { now, marks } = matchLine(state, 0);
    expect(now).toBeCloseTo(0.33);
    expect(marks).toHaveLength(12);
    expect(marks[0]).toMatchObject({ side: "left", cause: "rocket", along: 0.03 });
    expect(marks[1]).toMatchObject({ side: "right", cause: "railgun", along: 0.07 });
  });

  it("gives a fall to nobody", () => {
    const state = withDeath(duel(NOW), 16, 0, 1022, NOW);
    expect(matchLine(state, 0).marks.at(-1)).toMatchObject({ side: "nobody", cause: "lava" });
  });

  it("grows past the time limit in sudden death", () => {
    const { now, marks } = matchLine(previewDuel("sudden", NOW), 0);
    expect(now).toBe(1);
    expect(marks.at(-1)!.along).toBeCloseTo((8.8 * 60) / (10.4 * 60));
  });

  it("starts again with the match, and leaves the warm-up's deaths out", () => {
    const again = withCommand(duel(NOW), "map_restart", NOW);
    expect(again).toMatchObject({ story: [], returning: [], played: null });
    const warm = withDeath(previewDuel("count", NOW), 6, 1, 0, NOW);
    expect(warm.story).toEqual([]);
    expect(warm.kills).toHaveLength(1);
  });

  it("is for duels alone", () => {
    const rules = "\\g_gametype\\0\\timelimit\\10";
    const state = withDeath({ ...withConfig(duel(NOW), CONFIG.rules, rules), story: [] }, 6, 1, 0, NOW);
    expect(state.story).toEqual([]);
  });
});

describe("sudden death", () => {
  it("starts at the time limit when the scores are level", () => {
    expect(suddenDeath(previewDuel("sudden", NOW))).toBe(24);
    expect(suddenDeath(duel(NOW))).toBeNull();
  });

  it("isn't for a match with a winner, or one that is over", () => {
    const state = duel(NOW, { minute: 10.1 });
    expect(suddenDeath(state)).toBeNull();
    expect(suddenDeath(previewDuel("over", NOW))).toBeNull();
  });
});

describe("what the player took", () => {
  const took = (pickups: readonly number[], time: number, state = duel(NOW)) => snap(state, { time, pickups });

  it("counts down armour and mega health, and nothing else", () => {
    let state = took([2], 4 * MINUTE);
    state = took([2, 7], 4 * MINUTE + 5000, state);
    state = took([2, 7, 1], 4 * MINUTE + 6000, state);
    expect(state.returning.map(({ item, seconds }) => [item.name, seconds])).toEqual([
      ["Armour", 19],
      ["Mega health", 34],
    ]);
    expect(took([2, 7, 1], 4 * MINUTE + 25_000, state).returning.map(({ item }) => item.name)).toEqual(["Mega health"]);
  });

  it("goes on over the player's death", () => {
    const state = took([3], 4 * MINUTE);
    const dead = snap(state, { time: 4 * MINUTE + 1000, pickups: [3], move: 3, health: -5 });
    expect(dead.returning).toMatchObject([{ seconds: 24 }]);
  });

  it("never tells what a watched player took", () => {
    const watched = { client: 1, flags: 4096 };
    const state = snap(previewDuel("watch", NOW), { time: 8 * MINUTE, ...watched });
    expect(snap(state, { time: 8 * MINUTE + 50, ...watched, pickups: [2] }).returning).toEqual([]);
  });
});

describe("the line of those who wait", () => {
  it("is in the server's order", () => {
    expect(queueOf(duel(NOW))).toEqual([2, 4]);
    expect(turnOf(previewDuel("watch", NOW))).toBe("You’re 2nd in line, after Sarge");
    expect(turnOf(duel(NOW))).toBeNull();
  });

  it("tells the next one so", () => {
    const state = previewDuel("watch", NOW);
    const next = { ...state, rows: state.rows.filter(({ client }) => client !== 2) };
    expect(turnOf(next)).toBe("You play the winner next");
  });

  it("is asked for when someone joins or changes sides, and not for a new name", () => {
    const state = duel(NOW);
    expect(wantsScores(state)).toBe(false);
    const ace = (team: number, name = "Ace") => `\\n\\${name}\\t\\${team}`;
    const joined = withConfig(state, CONFIG.players + 7, ace(3));
    expect(wantsScores(joined)).toBe(true);
    const listed = withCommand(joined, "scores 0 0 0", NOW);
    expect(wantsScores(listed)).toBe(false);
    expect(wantsScores(withConfig(listed, CONFIG.players + 7, ace(3, "Ace of Base")))).toBe(false);
    expect(wantsScores(withConfig(listed, CONFIG.players + 7, ace(0)))).toBe(true);
    expect(wantsScores(withConfig(listed, CONFIG.players + 7, ""))).toBe(true);
  });
});

describe("the words", () => {
  it("say how the match stands", () => {
    const of = (a: number, b: number, own = true) =>
      standingOf({ left: side(0, a), right: side(1, b) }, "Ace", "Visor", own);
    expect(of(8, 5)).toBe("You lead by 3, 8 to 5");
    expect(of(4, 6)).toBe("Visor leads by 2, 4 to 6");
    expect(of(6, 4, false)).toBe("Ace leads by 2, 6 to 4");
    expect(of(5, 5)).toBe("Level at 5");
  });

  it("say what each has won", () => {
    expect(recordOf({ wins: 0, losses: 0 })).toBe("First match");
    expect(recordOf({ wins: 1, losses: 2 })).toBe("1 win, 2 losses");
  });
});

describe("the preview", () => {
  it.each(Object.keys(DUEL_MOMENTS) as DuelMoment[])("has %s", (moment) => {
    const state = previewDuel(moment, NOW);
    const phases: Partial<Record<DuelMoment, string>> = { dead: "dead", over: "over", watch: "watching" };
    expect(state.phase).toBe(phases[moment] ?? "playing");
    expect(state.live).toBe(true);
  });

  it("frags, dies and takes items as its moments say", () => {
    expect(previewDuel("frag", NOW).card).toMatchObject({ victim: "Visor", medal: "excellent", score: 8 });
    expect(duelOf(previewDuel("dead", NOW))).toEqual({ left: side(0, 7), right: side(1, 6) });
    expect(previewDuel("play", NOW).returning.map(({ seconds }) => seconds)).toEqual([13, 28]);
    expect(previewDuel("count", NOW).warmup).toBe(3);
  });
});
