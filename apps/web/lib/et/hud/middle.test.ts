// What stands around the middle of the picture: who is under the crosshair, what the keys do here, questions, and the
// states away from the fight.
import { describe, expect, it } from "vitest";
import { askView, openQuestion, voteText } from "./asks";
import { CS } from "./config";
import { downView, nearestMedic } from "./down";
import { liveView } from "./live";
import type { Question } from "./lines";
import { type Match, withAnswer, withHud, withLine, withMarks } from "./match";
import type { HudNumbers } from "./numbers";
import { papersView } from "./papers";
import { LONG_S, matchOf, type Scene } from "./preview/scene";
import { promptView } from "./prompt";
import { sightView } from "./sight";
import { targetView } from "./target";
import { startNow, waitView, watchView } from "./wait";

const of = (numbers: Partial<HudNumbers>, scene: Partial<Scene> = {}) => matchOf({ ...scene, numbers });
const after = (state: Match, ms: number): Match => ({ ...state, time: state.time + ms });
const PLIERS = 21;

describe("who is under the crosshair", () => {
  const friend = { targetKind: 1, targetClient: 1, targetClass: 1, targetHealth: 61, targetMax: 122 };

  it("is a friend with class, rank and health", () => {
    expect(targetView(of(friend))).toEqual({
      kind: "friend",
      name: "Kowalski",
      sign: "medic",
      cls: "medic",
      rank: { level: 2, name: "Corporal" },
      side: "allies",
      health: 0.5,
      points: 61,
    });
  });

  it("fades when one looks away, and says nothing of nobody", () => {
    const fades = of({ ...friend, targetAge: 125 });
    expect(liveView(fades).look).toBe(0.5);
    // Only that changes with each picture: what React draws stays the same.
    expect(targetView(fades)).toEqual(targetView(of(friend)));
    expect(targetView(of({ ...friend, targetAge: 250 }))).toBeNull();
    expect(targetView(of({}))).toBeNull();
  });

  it("is an enemy in disguise without a name", () => {
    const spy = { ...friend, targetKind: 2, targetClient: 9 };
    expect(targetView(of({ ...spy, team: 2 }))).toMatchObject({
      kind: "spy",
      name: "An enemy in disguise",
      health: null,
      side: "axis",
    });
    expect(targetView(of({ ...spy, team: 1 }))).toMatchObject({ side: "allies" });
  });

  it("is a vehicle or a building by the server's names", () => {
    const strings = { [CS.movers]: "\\90\\The Truck", [CS.buildings]: "\\91\\Bridge gate" };
    const thing = { targetEntity: 90, targetHealth: 1, targetMax: 4 };
    expect(targetView(of({ ...thing, targetKind: 3 }, { strings }))).toMatchObject({
      name: "The Truck",
      sign: "truck",
      health: 0.25,
    });
    expect(targetView(of({ ...thing, targetEntity: 91, targetKind: 4 }, { strings }))).toMatchObject({ sign: "door" });
    expect(targetView(of({ ...thing, targetEntity: 5, targetKind: 4 }, { strings }))!.name).toBe("Building");
  });

  it("is a mate's explosive", () => {
    expect(targetView(of({ targetKind: 5, targetClient: 6, targetClass: 26 }))).toMatchObject({
      name: "Novak: land mine",
      sign: "mine",
    });
  });
});

describe("what the keys do here", () => {
  it("opens and takes with the use key", () => {
    expect(promptView(of({ hint: 4 }))).toEqual({
      sign: "door",
      text: "Open the door",
      hint: "",
      action: "use",
      bank: null,
      shows: null,
    });
    expect(promptView(of({ hint: 6 }))!.action).toBeNull();
  });

  it("goes a moment after one looks away, and for the wounded", () => {
    expect(promptView(of({ hint: 4, hintAge: 251 }))).toBeNull();
    expect(promptView(of({ hint: 4, health: 0 }))).toBeNull();
    expect([promptView(of({ hint: 0 })), promptView(of({ hint: 200 }))]).toEqual([null, null]);
  });

  it("says to an engineer how to build, and to others that one is needed", () => {
    const build = (numbers: Partial<HudNumbers>, cls: Scene["cls"] = "engineer") =>
      promptView(of({ hint: 42, ...numbers }, { cls }))!;
    expect(build({}, "medic").text).toBe("An engineer can build here");
    expect(build({}).hint).toBe("Take the pliers");
    expect(build({ weapon: PLIERS })).toMatchObject({ text: "Build it", action: "attack", shows: null });
  });

  /** The server's next picture, a moment later, with this value of the hint. */
  const next = (state: Match, hintValue: number, ms = 50): Match =>
    withHud(state, { ...state.numbers!, hintValue, time: state.time + ms });

  it("is work while its value rises with the pliers in the hand, and rests when it no longer does", () => {
    const rests = of({ hint: 42, weapon: PLIERS, hintValue: 600 }, { cls: "engineer" });
    expect(promptView(rests)).toMatchObject({ text: "Build it", hint: "Hold", action: "attack", shows: "bar" });
    const works = next(rests, 620);
    expect(promptView(works)).toMatchObject({ text: "Building", hint: "Keep holding", shows: "ring" });
    expect(liveView(works).work).toBe(0.62);
    // How far it is changes with each picture: what React draws stays the same.
    expect(promptView(next(works, 640))).toEqual(promptView(works));
    expect(promptView(next(works, 620, 300))).toMatchObject({ shows: "ring" });
    expect(promptView(next(works, 620, 400))).toMatchObject({ text: "Build it", shows: "bar" });
    expect(promptView(next(works, 1000))).toMatchObject({ text: "Done", action: null, shows: "ring" });
  });

  it("never tells an engineer to go on with the gun in their hand", () => {
    const looks = (numbers: Partial<HudNumbers>) => of(numbers, { cls: "engineer" });
    // Armed dynamite: the server gives it a value of its own. Then what is half built.
    for (const [hint, value, text] of [
      [39, 20, "Arm or defuse it"],
      [42, 400, "Something can be built here"],
    ] as const) {
      const gun = looks({ hint, hintValue: value, weapon: 8 });
      const rest = { text, hint: "Take the pliers", action: null, shows: "bar" };
      expect(promptView(gun), text).toMatchObject(rest);
      // Somebody else works at it.
      expect(promptView(next(gun, value + 20)), text).toMatchObject(rest);
    }
    expect(promptView(looks({ hint: 39, hintValue: 20, weapon: PLIERS }))).toMatchObject({
      text: "Arm or defuse it",
      hint: "Hold",
      action: "attack",
      shows: "bar",
    });
  });

  it("shows the health of what breaks, which is no work: one still aims at it", () => {
    const whole = of({ hint: 9, hintValue: 1000 });
    expect(promptView(whole)).toMatchObject({ text: "It breaks", shows: "bar" });
    expect(promptView(next(whole, 700))).toMatchObject({ text: "It breaks", shows: "bar" });
  });

  it("says why something can't be taken or armed now, and what a place without a name is", () => {
    // The own side has as many of this weapon as the server allows.
    expect(promptView(of({ hint: 48 }))).toMatchObject({ text: "Your side has enough of these", action: null });
    expect(promptView(of({ hint: 49 }))).toEqual(promptView(of({ hint: 3 })));
    // Got up a moment ago.
    expect(promptView(of({ hint: 51 }))).toMatchObject({ sign: "lock", text: "Not while you get up", action: null });
  });

  it("names the digit of the tool to take, as the game's banks have it (weapBanksMultiPlayer in cg_weapons.c)", () => {
    const [ENGINEER, MEDIC] = [{ cls: "engineer" }, { cls: "medic" }] as const;
    for (const [hint, scene, words, bank] of [
      [38, ENGINEER, "Take the pliers", 5],
      [42, ENGINEER, "Take the pliers", 5],
      [39, ENGINEER, "Take the pliers", 5],
      [44, ENGINEER, "Take the pliers", 5],
      [41, ENGINEER, "Take the dynamite", 6],
      [40, MEDIC, "Take the syringe", 5],
    ] as const)
      expect(promptView(of({ hint, weapon: 8 }, scene)), `${hint}`).toMatchObject({ hint: words, bank, action: null });
    // In the hand, and for whoever can't take it, there is nothing to press for it.
    expect(promptView(of({ hint: 42, weapon: PLIERS }, ENGINEER))!.bank).toBeNull();
    expect(promptView(of({ hint: 40, weapon: 8 }, { cls: "soldier" }))!.bank).toBeNull();
  });

  it("knows dynamite, the syringe and a uniform", () => {
    expect(promptView(of({ hint: 41, weapon: 15 }))).toMatchObject({ sign: "dynamite", action: "attack" });
    expect(promptView(of({ hint: 39, weapon: 21 }))!.text).toBe("Arm or defuse it");
    expect(promptView(of({ hint: 40, weapon: 11 }, { cls: "medic" }))!.text).toBe("Get them back up");
    expect(promptView(of({ hint: 40 }))!.hint).toBe("A medic can get them up");
    const uniform = of({ hint: 43 });
    expect(promptView(uniform)).toMatchObject({ action: "use", text: "Take the uniform", hint: "Hold", shows: null });
    expect(promptView(next(uniform, 100))).toMatchObject({
      text: "Taking the uniform",
      hint: "Keep holding",
      shows: "ring",
    });
  });
});

describe("questions", () => {
  const ask = (about: Question, client = -1, by = -1, state = matchOf({})) =>
    withLine(state, { is: "question", about, client, by });
  const words = (state: Match) =>
    askView(state)
      ?.text.map(({ text }) => text)
      .join("");
  const vote = (text: string, ageMs = 9000, more: Record<number, string> = {}) =>
    matchOf({
      strings: {
        [CS.voteTime]: String((LONG_S - 1303) * 1000 - ageMs),
        [CS.voteText]: text,
        [CS.voteYes]: "3",
        ...more,
      },
    });

  it("show a vote with its count until one has voted, and then what one said", () => {
    const state = vote("nextmap");
    expect(askView(state)).toMatchObject({
      answers: { yes: "Yes", no: "No" },
      votes: { yes: 3, no: 0 },
      said: null,
      left: 21,
    });
    expect(words(state)).toBe("A vote: the next map");
    expect(askView(withAnswer(state, null, false))).toMatchObject({ answers: null, said: "no" });
    expect(askView(vote("nextmap", 30_000))).toBeNull();
  });

  it("know that one has voted when the server says so", () => {
    const state = vote("nextmap");
    expect(askView({ ...state, numbers: { ...state.numbers!, entityFlags: 0x4000 } })!.said).toBe("voted");
  });

  it("have our words for the server's votes, and its own for others", () => {
    const asked = [
      "maprestart",
      "kick Fox",
      "map town",
      "timelimit 20",
      "shuffleteams_norestart",
      "surrender",
      "antilag 1",
      // What the server writes, which is not what one calls them with.
      "Map Restart",
      "Change map to town",
      "Load Next Map",
      "Shuffle Teams (No Restart)",
      "Surrender [AXIS]",
      "Coin toss",
    ];
    expect(asked.map(voteText)).toEqual([
      "start the map again",
      "remove Fox",
      "the map town",
      "20 minutes a match",
      "mix the sides",
      "give up the match",
      "antilag 1",
      "start the map again",
      "the map town",
      "the next map",
      "mix the sides",
      "the Axis give up the match",
      "toss a coin",
    ]);
    expect(words(vote("[poll] Is it late?"))).toBe("Asked of all: Is it late?");
  });

  it("of the fireteam name who asks", () => {
    expect(words(ask("invite", 1))).toBe("Kowalski invites you to Able");
    expect(words(ask("propose", 4, 2))).toBe("Reyes proposes Miller");
    expect(words(ask("apply", 50))).toBe("Somebody wants to join your fireteam");
    expect(askView(ask("apply", 4))!.text[0]).toMatchObject({ strong: true, side: "allies" });
  });

  it("come one at a time, in the order the server takes the answers, before a vote", () => {
    const both = ask("join", -1, -1, ask("apply", 4, -1, vote("nextmap")));
    expect(openQuestion(both)!.about).toBe("apply");
    const first = withAnswer(both, openQuestion(both)!.key, true);
    expect(openQuestion(first)!.about).toBe("join");
    const second = withAnswer(first, openQuestion(first)!.key, true);
    expect(openQuestion(second)).toBeNull();
    expect(askView(second)!.votes).not.toBeNull();
  });

  it("end after twenty seconds, and tell what came of them", () => {
    expect(askView(after(ask("invite", 1), 20_000))).toBeNull();
    const told = withLine(matchOf({}), { is: "answer", about: "apply", answer: "approved" });
    expect(askView(told)).toMatchObject({ sign: "tick", answers: null, left: null });
    expect(words(told)).toBe("You are in the fireteam");
    expect(askView(after(told, 10_000))).toBeNull();
  });
});

describe("wounded", () => {
  const wounded: Partial<HudNumbers> = { health: 0, moveType: 3, killer: 9, killedBy: 8, tapOut: 1 };

  it("tells who it was, the nearest medic and the next start", () => {
    expect(downView(of(wounded))).toEqual({
      by: { client: 9, name: "Weber", side: "axis", you: false },
      weapon: { id: 0, name: "MP 40", art: "mp40", twice: false },
      words: "shot you",
      medic: { name: "Kowalski", metres: 12 },
      wave: 12,
      lives: null,
      giveUp: "press",
    });
    expect(downView(of({ ...wounded, killer: 0, killedBy: 32 }))).toMatchObject({ by: null, words: "fell too far" });
    expect(downView(of({}))).toBeNull();
  });

  it("says what was done to them, by whatever it was", () => {
    const by = (killedBy: number) => downView(of({ ...wounded, killedBy }))!.words;
    expect([5, 65, 17, 18, 22, 23, 26, 41, 63, 48, 60, 24, 999].map(by)).toEqual([
      "stabbed you",
      "stabbed you",
      "burned you",
      ...Array.from({ length: 6 }, () => "blew you up"),
      "ran you over",
      "pushed you",
      "got you",
      "got you",
    ]);
    const alone = (killedBy: number) => downView(of({ ...wounded, killer: 0, killedBy }))!.words;
    expect([18, 30, 41].map(alone)).toEqual(["blew yourself up", "were crushed", "stepped on a mine"]);
  });

  it("knows no medic too far away, or on the ground", () => {
    expect(downView(of(wounded, { at: [220, 100] }))!.medic).toBeNull();
    const state = of(wounded);
    const mates = state.marks.mates.map((mate) => ({ ...mate, state: "wounded" as const }));
    expect(nearestMedic(withMarks(state, { ...state.marks, mates }))).toBeNull();
  });

  it("makes sure before a life is given up, and keeps the last one", () => {
    const giveUp = (more: Partial<HudNumbers>) => downView(of({ ...wounded, ...more }))!.giveUp;
    expect([giveUp({}), giveUp({ tapOut: 0 }), giveUp({ tapOut: 2, livesLeft: 2 }), giveUp({ livesLeft: 0 })]).toEqual([
      "press",
      "wait",
      "hold",
      "never",
    ]);
  });
});

describe("waiting and watching", () => {
  const waits: Partial<HudNumbers> = { client: 1, moveFlags: 16384 | 4096 };

  it("waits for the reinforcements in a mate's game, with what one comes back as", () => {
    expect(waitView(of({ ...waits, nextClass: 4, nextWeapon: 25 }))).toMatchObject({
      through: { name: "Kowalski" },
      cls: "medic",
      back: "wave",
      left: 12,
      next: {
        side: "allies",
        cls: "covertops",
        first: { name: "Scoped Garand" },
        second: { name: "Colt" },
        start: "Old City",
        lost: false,
      },
    });
    expect(waitView(of({}))).toBeNull();
  });

  it("knows that no life is left, and that the match has not begun", () => {
    expect(waitView(of({ ...waits, livesLeft: 0 }))!.back).toBe("never");
    expect(waitView(of(waits, { early: true }))).toMatchObject({ back: "early", left: 25 });
  });

  it("names the place one gets in place of one that was lost", () => {
    expect(startNow(matchOf({ lost: true }), "allies")).toEqual({ name: "Allied camp", lost: true, id: 1 });
    expect(startNow({ ...matchOf({}), start: null }, "allies")).toEqual({ name: "The game picks", lost: false, id: 0 });
  });

  it("watches somebody, or nobody", () => {
    expect(watchView(of({ team: 3, client: 9 }, { on: null }))).toMatchObject({
      through: { name: "Weber" },
      others: 2,
    });
    expect(watchView(matchOf({ on: null }))).toMatchObject({ through: null, cls: null });
    expect(watchView(of({}))).toBeNull();
  });
});

describe("what one looks through", () => {
  it("is a scope, or binoculars with which a field ops calls artillery", () => {
    expect(sightView(of({ zoom: 1 }))).toEqual({ kind: "scope" });
    expect(sightView(of({ zoom: 2 }, { cls: "fieldops" }))).toEqual({ kind: "binoculars", calls: true });
    expect(sightView(of({ zoom: 2 }))).toEqual({ kind: "binoculars", calls: false });
    expect(sightView(of({}))).toBeNull();
  });

  it("is the mortar's scales, with the last shot until it fades", () => {
    const { time } = matchOf({});
    const mortar: Partial<HudNumbers> = { crosshairShown: 2, mortarYaw: 0, mortarPitch: 0 };
    expect(sightView(of(mortar))).toEqual({
      kind: "mortar",
      turns: { from: 60, to: 120 },
      ups: { from: 40, to: 90 },
      last: null,
      asks: [],
    });
    const shot = (age: number, impact: number) => {
      const sight = sightView(
        of({ ...mortar, shotAt: time - age, shotYaw: 0, shotPitch: -100, mortarImpactTime: impact }),
      );
      return sight?.kind === "mortar" ? sight.last : null;
    };
    expect(shot(1000, -1)).toEqual({ heading: 90, up: 70, outside: false, share: 1 });
    expect(shot(6500, time)!.share).toBe(0.5);
    expect(shot(1000, -2)).toBeNull();
  });

  it("tells the mortar where artillery is asked for", () => {
    const state = of({ crosshairShown: 2, x: 0, y: 0 }, { men: 16 });
    const asked = withMarks(state, {
      ...state.marks,
      requests: [{ client: 17, x: 100, y: 0, z: 0, time: state.time }],
    });
    expect(sightView(asked)).toMatchObject({ asks: [{ name: "Boyd", heading: 90, share: 1 }] });
  });
});

describe("papers that were taken", () => {
  it("are with one's own side, the enemy, or on the ground", () => {
    const papers = (flagBits: number, redFlags: number, blueFlags: number) =>
      papersView(of({ flagBits, redFlags, blueFlags })).map(({ key, with: by, count }) => [key, by, count]);
    expect(papers(0, 0, 0)).toEqual([]);
    expect(papers(1, 1, 0)).toEqual([["axis", "mates", 1]]);
    expect(papers(3, 0, 2)).toEqual([
      ["axis", "nobody", 0],
      ["allies", "enemies", 2],
    ]);
    expect(papersView(of({ flagBits: 1, redFlags: 1 }, { on: null }))).toEqual([]);
  });
});
