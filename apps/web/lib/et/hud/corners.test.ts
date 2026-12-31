// The HUD's corners and its top: own numbers, weapon, fireteam, clock.
import { describe, expect, it } from "vitest";
import { armsView, crosshairView } from "./arms";
import { asClock, clockView } from "./clock";
import { CS } from "./config";
import { fireteamView } from "./fireteam";
import { liveView, STILL } from "./live";
import { initialMatch, type Match, withConfig, withLine, withMarks } from "./match";
import type { HudNumbers } from "./numbers";
import { ownView } from "./own";
import { mostHealth } from "./pieces";
import { bitsOf, matchOf, type Scene } from "./preview/scene";
import { YOU } from "./preview/people";

const of = (numbers: Partial<HudNumbers>, scene: Partial<Scene> = {}) => matchOf({ ...scene, numbers });
const watching: Partial<HudNumbers> = { team: 3, client: 1, moveFlags: 4096 };

describe("the own numbers", () => {
  it("show health, class, rank, XP and the three skills the game shows", () => {
    expect(ownView(matchOf({}))).toMatchObject({
      through: null,
      side: "allies",
      cls: "engineer",
      rank: { level: 1, name: "Private 1st Class" },
      xp: 47,
      health: 84,
      low: false,
      lives: null,
      skills: [{ skill: "engineering" }, { skill: "battlesense" }, { skill: "lightweapons" }],
    });
  });

  it("show the skill of a heavy weapon while one holds it, but the soldier's once", () => {
    const skills = (state: Match) => ownView(state)!.skills.map(({ skill }) => skill);
    expect(skills(of({ mounted: 1 }))[2]).toBe("heavyweapons");
    expect(skills(of({ weapon: 49 }, { cls: "soldier" }))).toEqual(["heavyweapons", "battlesense", "lightweapons"]);
  });

  it("tell low health, a uniform, air, adrenaline and the shield after a start", () => {
    const { time } = matchOf({});
    expect(
      ownView(of({ health: 39, disguised: 1, disguiseClass: 1, breath: 900, adrenalineEnd: time + 1, livesLeft: 0 })),
    ).toMatchObject({ low: true, disguise: "medic", underWater: true, adrenaline: true, shielded: false, lives: 0 });
    expect(ownView(of({ shieldEnd: time + 1, carries: 1 }))).toMatchObject({ shielded: true, carries: true });
  });

  it("are those of whom one sees while one waits or watches", () => {
    expect(ownView(of({ ...watching, health: 70 }))).toMatchObject({ through: "Kowalski", cls: "medic", health: 70 });
    expect(ownView(of({ client: 1, moveFlags: 16384 | 4096, livesLeft: 2 }))).toMatchObject({
      cls: "medic",
      lives: null,
    });
  });

  it("are not there for one who flies freely or waits with nobody to look through, before the match and at its end", () => {
    const alone = of({ moveFlags: 16384, health: 0 });
    for (const state of [of({ team: 3 }), alone, initialMatch(), matchOf({ over: true })])
      expect(ownView(state)).toBeNull();
  });

  it("know the most health somebody may have: medics and Battle Sense add to it", () => {
    const state = matchOf({});
    // One medic among the Allies.
    expect(mostHealth(state, YOU)).toBe(110);
    expect(mostHealth(state, 1)).toBe(Math.floor(110 * 1.12));
    expect(mostHealth(matchOf({ levels: { ...matchOf({}).players.get(YOU)!.skills!, battlesense: 3 } }), YOU)).toBe(
      125,
    );
    expect(mostHealth(state, 50)).toBe(100);
  });
});

describe("the weapon", () => {
  it("shows its rounds, the grenades and the charge", () => {
    expect(armsView(matchOf({}))).toEqual({
      weapon: { id: 8, name: "Thompson", art: "thompson", twice: false },
      clip: 22,
      clipMax: 30,
      reserve: 60,
      other: null,
      low: false,
      grenades: { count: 4, art: "grenade" },
      charge: { ready: false, sign: "dynamite", waits: "dynamiteOff" },
      hot: false,
      cooking: false,
    });
  });

  it("tells a low clip, and nothing where a weapon has none", () => {
    expect(armsView(of({ clip: 7 }))!.low).toBe(true);
    expect(armsView(of({ clip: 8 }))!.low).toBe(false);
    expect(armsView(of({ weapon: 21, clip: -1, clipMax: -1, reserve: -1 }))).toMatchObject({
      clip: null,
      clipMax: null,
      reserve: null,
      low: false,
    });
    // A mortar has eleven shells and no clips.
    expect(armsView(of({ weapon: 43, clip: 11, clipMax: 1, reserve: -1 }))).toMatchObject({ clip: 11, clipMax: null });
  });

  it("shows the second pistol, heat, and the Axis' grenades", () => {
    const [low, high] = bitsOf([4, 36]);
    expect(armsView(of({ weapon: 36, akimboClip: 5, weaponsLow: low, weaponsHigh: high }))).toMatchObject({
      weapon: { twice: true },
      other: 5,
      grenades: { art: "stick" },
    });
    expect(armsView(of({ heat: 200 }))!.hot).toBe(true);
    expect(armsView(of({ grenadeLeft: 2500 }))!.cooking).toBe(true);
  });

  it("has the charge ready when it is enough for what is in the hand", () => {
    const ready = { charge: 700, chargeCost: 660 };
    expect(armsView(of(ready))!.charge!.ready).toBe(true);
    // The held weapon is not charged.
    expect(armsView(of({ ...ready, chargedLow: 0 }))!.charge!.ready).toBe(false);
    expect(armsView(of({ ...ready, weapon: 19 }, { cls: "medic" }))!.charge!.sign).toBe("medkit");
    expect(armsView(of({ ...ready, weapon: 26 }))!.charge!.sign).toBe("mine");
  });

  it("is gone for the wounded, and shows another's rounds without their grenades", () => {
    expect(armsView(of({ health: 0, moveType: 3 }))).toBeNull();
    expect(armsView(of({ ...watching, clip: 3 }))).toMatchObject({ clip: 3, grenades: { count: null } });
  });

  it("has a sight by what one looks through", () => {
    const sights = (numbers: Partial<HudNumbers>) => crosshairView(of(numbers)).kind;
    expect(sights({})).toBe("cross");
    expect(sights({ crosshairShown: 0 })).toBe("none");
    expect(sights({ crosshairShown: 0, zoom: 1 })).toBe("scope");
    expect(sights({ crosshairShown: 0, zoom: 2 })).toBe("binoculars");
    expect(sights({ crosshairShown: 2 })).toBe("mortar");
    expect(crosshairView(of({ noShoot: 1 }))).toMatchObject({ friend: true, cannot: false });
    expect(crosshairView(of({ noShoot: 2 }))).toMatchObject({ friend: false, cannot: true });
  });
});

describe("the fireteam", () => {
  it("lists the mates, the leader first, without oneself", () => {
    const team = fireteamView(matchOf({}))!;
    expect(team.name).toBe("Able");
    expect(team.mates.map(({ name, state }) => [name, state])).toEqual([
      ["Kowalski", "up"],
      ["Reyes", "up"],
      ["Dunn", "wounded"],
    ]);
    expect(team.mates[0]).toMatchObject({ leads: true, cls: "medic", health: 96, low: false, square: "C 4" });
    expect(team.mates[1]).toMatchObject({ low: true, disguised: true });
    expect(team.mates[2]).toMatchObject({ health: 0, share: 0 });
  });

  it("tells the class a mate comes back as, the shield after a start, and a private team", () => {
    const team = fireteamView(matchOf({ friends: 5 }))!;
    expect(team.mates.map(({ name, cls, next }) => [name, cls, next])).toEqual([
      ["Kowalski", "medic", null],
      ["Reyes", "covertops", null],
      ["Dunn", "soldier", "medic"],
      ["Lindqvist", "fieldops", null],
      ["Novak", "engineer", null],
    ]);
    expect(team.mates.filter(({ shielded }) => shielded).map(({ name }) => name)).toEqual(["Novak"]);
    expect([team.closed, fireteamView(matchOf({}))!.closed]).toEqual([true, false]);
  });

  it("shows five mates, and no team at all without one", () => {
    expect(fireteamView(matchOf({ friends: 5 }))!.mates).toHaveLength(5);
    expect(fireteamView(matchOf({ friends: 0 }))).toBeNull();
  });

  it("has the sign of what a mate called, for five seconds", () => {
    const call = {
      is: "call",
      from: 1,
      to: "side",
      id: "NeedAmmo",
      random: 0,
      recording: -1,
      own: "",
      at: null,
    } as const;
    const state = withLine(matchOf({}), { ...call, silent: false });
    expect(fireteamView(state)!.mates[0]!.calls).toBe("ammo");
    expect(fireteamView({ ...state, time: state.time + 5000 })!.mates[0]!.calls).toBeNull();
  });

  it("knows no health of one the server has not told of", () => {
    const state = matchOf({});
    const bare = withMarks(state, { ...state.marks, mates: [] });
    expect(fireteamView(bare)!.mates[0]).toMatchObject({ state: "up", health: null, low: false, square: null });
  });

  it("is that of whom one watches", () => {
    expect(fireteamView(of(watching))!.mates.map(({ name }) => name)).toEqual(["You", "Reyes", "Dunn"]);
  });
});

describe("the clock", () => {
  it("counts down with the own side's reinforcements only", () => {
    expect(clockView(matchOf({}))).toEqual({
      phase: "play",
      left: 1303,
      of: 1800,
      words: "",
      waves: [{ side: "allies", left: 12 }],
      ready: null,
    });
    // An enemy's is not told; if it were, it would not show.
    expect(clockView(of({ reinfAxis: 5 })).waves).toEqual([{ side: "allies", left: 12 }]);
    expect(clockView(of({ team: 3, reinfAxis: 5, reinfAllies: 9 })).waves).toHaveLength(2);
  });

  it("goes on without a time limit", () => {
    expect(clockView(withConfig(of({ roundLeft: -1 }), CS.rules, "\\timelimit\\0"))).toMatchObject({
      left: null,
      of: null,
    });
  });

  it("says that it is paused, over, or about to begin", () => {
    expect(clockView(of({ paused: 1 }))).toMatchObject({ phase: "paused", left: 1303 });
    expect(clockView(matchOf({ over: true }))).toMatchObject({ phase: "over", waves: [] });
    expect(clockView(matchOf({ early: true }))).toMatchObject({
      phase: "early",
      left: 25,
      words: "The match starts in",
    });
    expect(clockView(of({ gameState: 4 }, { strings: { [CS.rules]: "\\g_minGameClients\\1" } }))).toMatchObject({
      phase: "waits",
      words: "Waits for 1 more player",
    });
  });

  it("asks whether one is ready while the match waits for its players", () => {
    const waits = (numbers: object) => clockView(of({ gameState: 2, warmupAt: 0, ...numbers })).ready;
    expect([waits({}), waits({ entityFlags: 8 }), waits({ gameState: 4 })]).toEqual([false, true, false]);
    // Nobody is asked once the time counts down, or plays; nor is one who only watches.
    expect([waits({ warmupAt: 9_999_999 }), waits({ gameState: 0 }), waits({ team: 3 })]).toEqual([null, null, null]);
  });

  it("writes seconds as minutes", () => {
    expect([asClock(0), asClock(59), asClock(754)]).toEqual(["0:00", "0:59", "12:34"]);
  });
});

describe("what moves with every picture", () => {
  it("comes as shares and headings", () => {
    const { time } = matchOf({});
    const live = liveView(of({ adrenalineEnd: time + 5000, damageEnd: time + 250, damageAngle: 900, pitch: -100 }));
    expect(live).toMatchObject({
      stamina: 0.62,
      charge: 0.45,
      chargeNeed: 0.66,
      heading: 58,
      pitch: 10,
      eyes: 40,
      fov: 90,
    });
    expect(live).toMatchObject({ adrenaline: 0.5, hurt: { angle: 90, share: 0.5 }, mortar: null });
  });

  it("knows how one stands and what one looks through", () => {
    expect(liveView(of({ entityFlags: 0x10 })).eyes).toBe(16);
    expect(liveView(of({ entityFlags: 0x80000 })).eyes).toBe(-8);
    expect(liveView(of({ zoom: 1, zoomValue: 200 }), 100).fov).toBe(20);
    expect([liveView(of({ mounted: 1 })).fov, liveView(of({}), 100).fov]).toEqual([55, 100]);
    expect(liveView(of({ crosshairShown: 2, aimYaw: 0, aimPitch: -100 })).mortar).toEqual({ heading: 90, up: 70 });
  });

  it("stands still before the engine speaks", () => {
    expect(liveView(initialMatch())).toBe(STILL);
  });
});
