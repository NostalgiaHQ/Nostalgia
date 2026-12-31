import { describe, expect, it } from "vitest";
import { CS } from "./config";
import { joinView, refusalSince } from "./join";
import { armUse, classUse, firstPicks, picksNow, settle, sideLock } from "./joinRules";
import { type Match, withLine } from "./match";
import { matchOf, type Scene, VETERAN } from "./preview/scene";
import type { ClassName } from "./classes";
import type { Picks } from "./view";

const ENGINEER: Picks = { side: "allies", cls: "engineer", first: 8, second: 7, start: 2 };
/** Who has just come, and is on no side. */
const newcomer = (more: Partial<Scene> = {}): Match => matchOf({ on: null, ...more });
const limits = (text: string) => ({ [CS.limits]: text });
const toggles = (bits: number) => ({ [CS.toggles]: String(bits) });
const choice = (state: Match, cls: ClassName, side: Picks["side"] = "allies") =>
  joinView(state, "class", { ...ENGINEER, side }).classes.find((one) => one.cls === cls)!;

describe("which sides one may join", () => {
  it("is both, unless the server says otherwise", () => {
    expect(sideLock(newcomer(), "allies").locked).toBe("");
    expect(sideLock(newcomer({ strings: toggles(32) }), "allies").locked).toBe("Closed");
    expect(sideLock(newcomer({ strings: limits("\\m\\7") }), "allies").locked).toBe("Full");
  });

  it("is not the one with more players where the server keeps them even", () => {
    // Seven Allies and eight of the Axis.
    const state = newcomer({ strings: toggles(256) });
    expect([sideLock(state, "allies").locked, sideLock(state, "axis").locked]).toEqual(["", "Too many"]);
  });

  it("is always one's own", () => {
    expect(sideLock(matchOf({ strings: toggles(32 | 256) }), "allies").locked).toBe("");
  });

  it("is the smaller one to begin with", () => {
    expect(firstPicks(newcomer()).side).toBe("allies");
    expect(firstPicks(matchOf({}))).toEqual(ENGINEER);
    expect(picksNow(newcomer())).toBeNull();
  });
});

describe("which classes and weapons are free", () => {
  it("counts who plays a class now or will from their next start", () => {
    const state = newcomer();
    expect(classUse(state, "allies", "covertops")).toEqual({ taken: 2, most: 2 });
    expect(choice(state, "covertops")).toMatchObject({
      locked: "2 of 2, full",
      why: "As many as this server allows",
      limit: 2,
    });
    expect(choice(state, "medic")).toMatchObject({ locked: "", players: 1, limit: null });
    expect(choice(newcomer({ strings: limits("\\c1\\0") }), "medic").locked).toBe("not here");
  });

  it("tells nothing of the other side's classes to who is on one", () => {
    expect(choice(matchOf({}), "covertops", "axis")).toMatchObject({ players: null, limit: null, locked: "" });
    expect(joinView(matchOf({}), "side", ENGINEER).sides.map(({ classes }) => classes !== null)).toEqual([
      true,
      false,
      false,
    ]);
  });

  it("counts a heavy weapon in any hands of the side, by its limit and by the server's share", () => {
    expect(armUse(newcomer(), "allies", "w0")).toEqual({ taken: 1, most: 1 });
    const [, , , , mortar] = joinView(newcomer(), "weapon", { ...ENGINEER, cls: "soldier" }).firsts;
    expect(mortar).toMatchObject({ weapon: { name: "Mortar" }, locked: "1 of 1 in use" });
    const strings = { [CS.rules]: "\\g_heavyWeaponRestriction\\10", [CS.limits]: "" };
    expect(armUse(newcomer({ strings }), "allies", "w0").most).toBe(1);
  });

  it("needs a skill for two pistols, and for the soldier's submachine gun", () => {
    const seconds = (state: Match, cls: ClassName, first: number) =>
      joinView(state, "weapon", { ...ENGINEER, cls, first }).seconds;
    expect(seconds(newcomer(), "engineer", 8)[1]).toMatchObject({ locked: "Light Weapons 2 of 4" });
    expect(seconds(newcomer(), "engineer", 8)[1]!.why).toMatch(/level 4/);
    const soldiers = seconds(newcomer({ levels: { ...VETERAN, heavyweapons: 4 } }), "soldier", 49);
    expect(soldiers.map(({ weapon, locked }) => [weapon.name, locked])).toEqual([
      ["Colt", ""],
      ["Two Colts", ""],
      ["Thompson", ""],
    ]);
    // Not beside itself.
    expect(seconds(newcomer(), "soldier", 8)).toHaveLength(2);
  });
});

describe("what gives way", () => {
  it("takes a class that is free, and a weapon that is", () => {
    const { picks, said } = settle(newcomer(), { ...ENGINEER, cls: "covertops" });
    expect(picks).toMatchObject({ cls: "soldier", first: 8 });
    expect(said).toBe("Covert Ops is full, so you play Soldier.");
    const mortar = settle(newcomer(), { ...ENGINEER, cls: "soldier", first: 34 });
    expect(mortar.picks.first).toBe(8);
    expect(mortar.said).toBe("The Mortar is in use, so you carry the Thompson.");
  });

  it("goes to the other side, or watches where neither takes anybody", () => {
    const uneven = settle(newcomer({ strings: toggles(256) }), { ...ENGINEER, side: "axis" });
    expect(uneven.picks.side).toBe("allies");
    expect(uneven.said).toMatch(/^The Axis take nobody now/);
    expect(settle(newcomer({ strings: toggles(32) }), ENGINEER).picks.side).toBe("watch");
  });

  it("changes the weapons with the side, and drops a place of the other side", () => {
    const { picks } = settle(newcomer(), { ...ENGINEER, side: "axis" });
    expect(picks).toEqual({ side: "axis", cls: "engineer", first: 3, second: 2, start: 0 });
  });

  it("gives the best second weapon one may have, as the game does", () => {
    const wish = { ...ENGINEER, second: 0 };
    expect(settle(newcomer(), wish).picks.second).toBe(7);
    expect(settle(newcomer({ levels: VETERAN }), wish).picks.second).toBe(35);
  });
});

describe("the steps", () => {
  it("ask one question at a time, and know what comes", () => {
    const view = joinView(newcomer(), "class", ENGINEER);
    expect(view).toMatchObject({
      step: "class",
      on: null,
      title: "What will you be?",
      help: "Nobody plays Field Ops.",
    });
    expect(view.trail.map(({ label, text, here, ahead }) => [label, text, here, ahead])).toEqual([
      ["Side", "Allies", false, false],
      ["Class", "Engineer", true, false],
      ["Weapon", "Thompson, Colt", false, true],
      ["Start", "Old City", false, true],
    ]);
  });

  it("end after the side for who only watches", () => {
    const view = joinView(newcomer(), "weapon", { ...ENGINEER, side: "watch" });
    expect([view.step, view.trail.length, view.go]).toEqual(["side", 1, { label: "Watch", orders: [] }]);
    expect(joinView(matchOf({}), "side", { ...ENGINEER, side: "watch" }).go).toEqual({
      label: "Leave your side and watch",
      orders: ["team s 0 0 0"],
    });
  });

  it("give more rounds with Light Weapons", () => {
    const clips = (levels?: Scene["levels"]) => joinView(newcomer(levels ? { levels } : {}), "weapon", ENGINEER);
    expect(clips().firsts[0]).toMatchObject({ clip: 30, spare: 60 });
    expect(clips({ ...VETERAN, lightweapons: 0 }).firsts[0]).toMatchObject({ clip: 30, spare: 30 });
  });

  it("name the start nearest to the main objective, and how many come back at each", () => {
    const view = joinView(newcomer(), "start", ENGINEER);
    expect(view.help).toBe("Old City is nearest to the Old City wall.");
    expect(view.starts.map(({ name, words, picked }) => [name, words, picked])).toEqual([
      ["Allied camp", "2 come back here", false],
      ["Old City", "6 come back here", true],
      ["Anywhere", "The game picks", false],
    ]);
    // One counts oneself out.
    expect(joinView(matchOf({}), "start", ENGINEER).starts[1]!.words).toBe("5 come back here");
  });

  it("keep a place that was lost, for when it is won back", () => {
    const view = joinView(matchOf({ lost: true }), "start", ENGINEER);
    expect(view.starts.find(({ id }) => id === 2)).toMatchObject({
      lost: true,
      words: "now: Allied camp",
      picked: true,
    });
    // For who joins now it is the enemy's.
    expect(joinView(newcomer({ lost: true }), "start", ENGINEER).picks.start).toBe(0);
  });

  it("know no places of the side one changes to", () => {
    const view = joinView(matchOf({}), "start", { ...ENGINEER, side: "axis" });
    expect([view.starts, view.startsKnown, view.next]).toEqual([[], false, null]);
  });

  it("say when one starts", () => {
    expect(joinView(matchOf({}), "side", ENGINEER).next).toEqual({ label: "Next start in", left: 12 });
    expect(joinView(newcomer({ early: true }), "side", ENGINEER).next).toEqual({
      label: "The match starts in",
      left: 25,
    });
  });

  it("send only what is new", () => {
    const go = (state: Match, wish: Picks) => joinView(state, "start", wish).go;
    expect(go(newcomer(), ENGINEER)).toEqual({ label: "Join the Allies", orders: ["team b 2 8 7", "setspawnpt 2"] });
    expect(go(matchOf({}), ENGINEER)).toEqual({ label: "Back to the match", orders: [] });
    expect(go(matchOf({}), { ...ENGINEER, first: 24 })).toEqual({
      label: "Take this at the next start",
      orders: ["team b 2 24 7"],
    });
    expect(go(matchOf({}), { ...ENGINEER, start: 1 }).orders).toEqual(["setspawnpt 1"]);
    expect(go(matchOf({}), { ...ENGINEER, side: "axis" })).toEqual({
      label: "Change to the Axis",
      orders: ["team r 2 3 2"],
    });
  });

  it("tell why the server said no to the last wish", () => {
    const refused = withLine(matchOf({}), { is: "centre", text: "Soldier is not available! Choose another class!" });
    expect(refusalSince(refused, 0)).toMatch(/^The server says: Soldier/);
    expect(refusalSince(refused, refused.centre!.key)).toBe("");
    expect(refusalSince(withLine(matchOf({}), { is: "centre", text: "Welcome" }), 0)).toBe("");
  });
});
