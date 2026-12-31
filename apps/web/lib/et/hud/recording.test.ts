// The HUD against a real match (recordingFixture.ts): the player watches, joins the Allies as a soldier, shoots, throws a
// grenade, dies by it, comes back, and the Axis win. Only this computer may have it.
import { beforeAll, describe, expect, it } from "vitest";
import { type Hud, openHud } from "./link";
import { openRecording, play } from "./recordingFixture";
import { goalThings } from "./things";

const recording = openRecording();

describe.skipIf(!recording)("a recorded match", () => {
  const sent: string[] = [];
  let hud: Hud;
  /** Goes on to a moment of it, in milliseconds. The tests go through the match in order. */
  let at: (ms: number) => Hud["parts"];
  const verbs = () => new Map(hud.parts.goals.get().goals.map(({ number, verb }) => [number, verb]));
  const onMap = (name: string) => goalThings(hud.match.get()).find((goal) => goal.name === name)?.verb;

  beforeAll(() => {
    const opened = openHud({ run: () => {}, send: (order) => sent.push(order) > 0, engine: () => null });
    hud = opened.hud;
    let from = -Infinity;
    at = (ms) => {
      play(recording!, opened.hooks, ms, from);
      from = ms;
      return hud.parts;
    };
  });

  it("begins with watching: both sides' reinforcements, and no numbers of one's own", () => {
    const { own, arms, watch, clock } = at(9000);
    expect([own.get(), arms.get()]).toEqual([null, null]);
    expect(watch.get()).toMatchObject({ through: null });
    expect(clock.get()).toMatchObject({ phase: "play", left: 1793, waves: [{ side: "allies" }, { side: "axis" }] });
  });

  it("knows the soldier's numbers, weapon, grenades and fireteam from the start on", () => {
    const { own, arms, fireteam, clock } = at(13_000);
    expect(own.get()).toMatchObject({ side: "allies", cls: "soldier", health: 110, healthMax: 120, shielded: true });
    expect(arms.get()).toMatchObject({ weapon: { art: "thompson" }, clip: 30, reserve: 60, grenades: { count: 4 } });
    expect(fireteam.get()).toMatchObject({ name: "Able" });
    expect(fireteam.get()!.mates.map(({ cls }) => cls)).toEqual([
      "engineer",
      "medic",
      "fieldops",
      "covertops",
      "medic",
    ]);
    expect(clock.get()!.waves).toMatchObject([{ side: "allies" }]);
  });

  it("knows what there is to do at each place, and what a soldier does for it", () => {
    const { goals } = hud.parts;
    expect(goals.get().goals[0]).toMatchObject({ number: 3, name: "Old City Wall", state: "now", counts: true });
    expect(goals.get().goals[0]!.step).toMatch(/Clear the way for an engineer/);
    expect([...verbs()]).toEqual([
      [3, "Blow up"],
      [1, "Blow up"],
      [2, "Blow up"],
      [4, ""],
      [5, "Build"],
      [6, "Build"],
      [7, "Build"],
      // Nobody has said that the Axis have built it.
      [8, ""],
    ]);
    expect([onMap("Old City Wall"), onMap("Allied Command Post")]).toEqual(["Blow up", "Build"]);
    expect(hud.parts.radar.get()).toMatchObject({ picture: { map: "oasis", floors: 1 } });
  });

  it("hears chat and calls, and who joined", () => {
    const { talk, news } = at(16_700);
    expect(talk.get()[0]).toMatchObject({ from: { you: true }, to: "all", text: "Hello from the page", voice: false });
    expect(talk.get()[1]).toMatchObject({ voice: true, text: "Hi" });
    expect(news.get().every(({ sign, big }) => sign === "team" && !big)).toBe(true);
  });

  it("asks what the server asks, one question at a time, and then the vote", () => {
    expect(at(19_000).ask.get()).toMatchObject({ sign: "lock", answers: { yes: "Yes", no: "No" }, votes: null });
    expect(at(40_000).ask.get()).toMatchObject({ votes: expect.anything() });
  });

  it("counts the grenade that was thrown", () => {
    expect(hud.match.get().grenades).toBe(3);
    expect(hud.parts.arms.get()).toMatchObject({ weapon: { art: "thompson" }, grenades: { count: 3 } });
  });

  it("tells who hit whom with what, and the player's own death", () => {
    const { down, arms, kills, crosshair } = at(41_000);
    expect(down.get()).toMatchObject({ by: null, giveUp: "press" });
    expect([arms.get(), crosshair.get().kind]).toEqual([null, "none"]);
    expect(kills.get()[0]).toMatchObject({
      by: { side: "axis" },
      who: { side: "allies" },
      weapon: { art: "mp40" },
      head: true,
    });
    expect(kills.get().some(({ teamKill }) => teamKill)).toBe(true);
    expect(kills.get().at(-1)).toMatchObject({ by: null, who: { you: true } });
  });

  it("shows a mate's game while one waits, without a count of their grenades", () => {
    const { wait, arms, down } = at(42_700);
    expect(wait.get()).toMatchObject({
      through: { client: 2 },
      back: "wave",
      next: { cls: "soldier", first: { art: "thompson" } },
    });
    expect(arms.get()!.grenades).toMatchObject({ count: null });
    expect(down.get()).toBeNull();
  });

  it("starts anew, with what was built since", () => {
    const { own, arms, wait } = at(44_500);
    expect(own.get()).toMatchObject({ through: null, health: 120 });
    expect(arms.get()!.grenades).toMatchObject({ count: 4 });
    expect(wait.get()).toBeNull();
    const states = new Map(hud.parts.goals.get().goals.map(({ number, state }) => [number, state]));
    expect([states.get(5), states.get(7), states.get(6)]).toEqual(["done", "done", "open"]);
    // The own command post stands now.
    expect(onMap("Allied Command Post")).toBe("Defend");
    expect(goalThings(hud.match.get(), "axis").find(({ name }) => name === "Allied Command Post")!.verb).toBe(
      "Blow up",
    );
  });

  it("ends with the winners, everybody's numbers and the awards", () => {
    const end = at(Infinity).end.get()!;
    // What was built last did not win it.
    expect(end).toMatchObject({ winner: "axis", title: "The Axis win", said: "After 0:49.", played: 49 });
    expect(end.sides.map(({ side, rows }) => [side, rows.length])).toEqual([
      ["allies", 8],
      ["axis", 8],
    ]);
    // The other side's classes are known now.
    expect(end.sides[1]!.rows.every(({ cls }) => cls !== null)).toBe(true);
    expect(end.person).toMatchObject({ client: 0, kills: 0, ownKills: 1, minutes: 0 });
    expect(end.person!.weapons.map(({ weapon, shots }) => [weapon.art, shots])).toEqual([
      ["thompson", 82],
      ["grenade", 1],
    ]);
    expect(end.awards).toHaveLength(21);
  });

  it("asks the server for no more than it needs", () => {
    expect(sent.slice(0, 2)).toEqual(["getspawnpt", "getspawnpt"]);
    expect(new Set(sent)).toEqual(new Set(["getspawnpt", "score", "sgstats 0"]));
  });
});
