import { describe, expect, it } from "vitest";
import { awardsView } from "./awards";
import { CS } from "./config";
import { endView, personView } from "./end";
import { withHud } from "./match";
import { readAddress } from "./preview/address";
import { sceneOf } from "./preview/moments";
import { YOU } from "./preview/people";
import { matchOf } from "./preview/scene";
import { accuracyOf, scoresView, weaponCounts } from "./scores";

const scene = (view: string, is: string) => sceneOf(readAddress({ view, is })).match;

describe("the scores", () => {
  it("have the own side first, the best on top, with its XP and ping", () => {
    const { sides } = scoresView(matchOf({}))!;
    expect(sides.map(({ side }) => side)).toEqual(["allies", "axis"]);
    const [own] = sides;
    expect(own!.rows.map(({ xp }) => xp)).toEqual(own!.rows.map(({ xp }) => xp).toSorted((a, b) => b - a));
    expect(own!.xp).toBe(own!.rows.reduce((sum, { xp }) => sum + xp, 0));
    // Bots' pings count for nothing.
    const pings = own!.rows.filter(({ bot }) => !bot).map(({ ping }) => ping!);
    expect(own!.ping).toBe(Math.round(pings.reduce((sum, ping) => sum + ping, 0) / pings.length));
  });

  it("tell class, rank and state of the own side only; who carries something of both", () => {
    const [own, theirs] = scoresView(matchOf({ papers: true }))!.sides;
    const states = Object.fromEntries(own!.rows.map(({ name, state }) => [name, state]));
    expect(states).toMatchObject({
      Dunn: "wounded",
      Miller: "waits",
      Reyes: "disguised",
      Ortiz: "started",
      Hale: "carries",
    });
    expect(theirs!.rows.every(({ cls, rank }) => cls === null && rank === null)).toBe(true);
    expect(theirs!.rows.filter(({ state }) => state !== null).map(({ state }) => state)).toEqual(["carries"]);
  });

  it("tell who is ready before the match, and nobody's numbers", () => {
    const view = scoresView(scene("scores", "early"))!;
    expect(view.you).toBeNull();
    expect(new Set(view.sides.flatMap(({ rows }) => rows.map(({ state }) => state)))).toEqual(new Set(["ready", null]));
  });

  it("count lives where the server does, and show who watches and who still joins", () => {
    expect(scoresView(matchOf({}))!.livesCounted).toBe(false);
    expect(scoresView(matchOf({ lives: true }))!.livesCounted).toBe(true);
    expect(scoresView(matchOf({}))!.watching).toEqual([
      { name: "Berg", ping: 22 },
      { name: "Tomsen", ping: null },
    ]);
  });

  it("have the player's own numbers once the server told them", () => {
    expect(scoresView(matchOf({}))!.you).toBeNull();
    const { you } = scoresView(scene("scores", "now"))!;
    expect(you).toMatchObject({ kills: 6, deaths: 5, damage: 820 });
    expect(you!.weapons[0]).toMatchObject({ weapon: { name: "Thompson" }, kills: 4 });
  });

  it("take the accuracy from the weapons one aims with", () => {
    const row = (counted: number, shots: number, hits: number) => ({
      counted,
      shots,
      hits,
      kills: 0,
      deaths: 0,
      heads: 0,
    });
    expect(accuracyOf([row(5, 100, 25), row(11, 10, 10)])).toBe(0.25);
    expect(accuracyOf([row(11, 10, 10)])).toBeNull();
    // One rocket hits many.
    expect(weaponCounts([row(8, 1, 3), row(0, 0, 0)])).toMatchObject([{ accuracy: 1 }]);
  });
});

describe("the end of a match", () => {
  it("says who won and by what, how long it took and when it goes on", () => {
    const end = endView(scene("end", "all"))!;
    expect(end).toMatchObject({ winner: "allies", title: "The Allies win", played: 1040, nextIn: 38 });
    expect(end.said).toMatch(/gun/);
    // What was done long before its end did not win it.
    const over = scene("end", "all");
    const early = { ...over, news: over.news.map((one) => ({ ...one, at: one.at - 60_000 })) };
    expect(endView(early)!.said).toBe("After 17:20.");
    // Dynamite planted 5 seconds before the end won nothing.
    const planted = over.news.map((one) => ({ ...one, kind: 0, at: over.time - 27_000 }));
    expect(endView({ ...over, news: planted })!.said).toBe("After 17:20.");
    // Nor did what was announced while the time ran out: 17:20 was all there was.
    expect(endView({ ...over, rules: { ...over.rules, timelimit: "17" } })!.said).toBe("After 17:20.");
    expect(endView(scene("end", "draw"))).toMatchObject({
      winner: "nobody",
      title: "Nobody wins",
      said: "After 17:20.",
    });
    expect(endView(matchOf({}))).toBeNull();
  });

  it("counts who is ready for the next map: people who play, and oneself by one's own flag", () => {
    const state = scene("end", "all");
    expect(endView(state)!.ready).toEqual({ yes: 5, of: 10, you: false });
    const ready = withHud(state, { ...state.numbers!, entityFlags: 8 });
    expect(endView(ready)!.ready).toEqual({ yes: 6, of: 10, you: true });
  });

  it("has everybody's kills, help and deaths", () => {
    const { sides } = endView(scene("end", "all"))!;
    expect(sides[0]!.rows.find(({ you }) => you)).toMatchObject({ kills: 11, assists: 4, deaths: 9 });
    expect(endView(matchOf({ over: true }))!.sides[0]!.rows[0]).toMatchObject({ kills: null, deaths: null });
  });

  it("shows one's own numbers, and another's when one asks", () => {
    const state = scene("end", "all");
    const { person } = endView(state)!;
    expect(person).toMatchObject({ client: YOU, minutes: 17, damage: 1480 });
    expect(person!.skills.find(({ skill }) => skill === "engineering")).toMatchObject({
      before: 1,
      level: 2,
      xp: 41,
      won: "arms and defuses faster",
    });
    expect(person!.skills.find(({ skill }) => skill === "battlesense")!.won).toBe("");
    const body = person!.body!;
    expect(body.head + body.arms + body.body + body.legs).toBeCloseTo(1);
    expect(endView(state, 8)!.person).toMatchObject({ name: "Brandt", kills: 23, body: null, damage: null });
    expect(personView(state, 50)).toBeNull();
  });

  it("names the best in each field, by the server's list", () => {
    const awards = awardsView(scene("end", "all"));
    expect(awards).toHaveLength(21);
    // The server sends a 0 for it, and the player's own text has the rank.
    expect(awards[0]).toMatchObject({ field: "Highest rank", name: "Kowalski", value: "Corporal", side: "allies" });
    const state = scene("end", "all");
    const player = state.players.get(1)!;
    const unknown = { ...state, players: new Map([...state.players, [1, { ...player, rank: null }]]) };
    expect(awardsView(unknown)[0]).toMatchObject({ name: "Kowalski", value: "" });
    expect(awards.find(({ field }) => field === "Most damage")).toMatchObject({ value: "3,140", side: "axis" });
    expect(awards.find(({ field }) => field === "Accuracy")!.value).toBe("38 %");
    expect(awards.filter(({ you }) => you).map(({ field }) => field)).toEqual(["Engineering"]);
    // Nobody was the best at that.
    expect(awards.find(({ field }) => field === "Team kills")).toMatchObject({ name: "", value: "" });
  });

  it("has one field more on a server that rates its players", () => {
    const words = scene("end", "all").strings.get(CS.awards)!.split(" ");
    const more = [...words.slice(0, 3), "1", "24.6", "2", ...words.slice(3)].join(" ");
    const awards = awardsView(matchOf({ over: true, strings: { [CS.awards]: more } }));
    expect(awards).toHaveLength(22);
    expect(awards[1]).toMatchObject({ field: "Highest rating", value: "25" });
    expect(awards[2]!.field).toBe("Most XP");
    expect(awardsView(matchOf({}))).toEqual([]);
  });
});
