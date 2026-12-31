import { describe, expect, it } from "vitest";
import { CS } from "../hud/config";
import { joinView } from "../hud/join";
import { withLine } from "../hud/match";
import { matchOf, type Scene, VETERAN } from "../hud/preview/scene";
import type { JoinStep, Picks } from "../hud/view";
import {
  afterPick,
  ANSWER_MS,
  answerTo,
  beginJoin,
  freeSeconds,
  joinAct,
  type JoinPick,
  lastJoined,
  pickOf,
  withPick,
} from "./joining";

const ENGINEER: Picks = { side: "allies", cls: "engineer", first: 8, second: 7, start: 2 };
const SOLDIER: Picks = { ...ENGINEER, cls: "soldier", first: 49, second: 35 };
const newcomer = (more: Partial<Scene> = {}) => matchOf({ on: null, ...more });
const viewOf = (step: JoinStep, picks = ENGINEER, state = newcomer()) => joinView(state, step, picks);

describe("joining begins", () => {
  const last = lastJoined({ ...ENGINEER, side: "axis" });

  it("with the side, and with what they joined as the last time picked already", () => {
    expect(beginJoin(newcomer(), "class", last)).toEqual({
      step: "side",
      picks: { ...ENGINEER, side: "axis", start: 0 },
    });
    expect(beginJoin(newcomer())).toMatchObject({ step: "side", picks: { cls: "soldier", first: 0 } });
  });

  it("with the class of who plays already, or with the question they asked for", () => {
    const { step, picks } = beginJoin(matchOf({}), null, last);
    expect([step, picks.side, picks.cls]).toEqual(["class", "allies", "engineer"]);
    expect(beginJoin(matchOf({}), "start", last).step).toBe("start");
  });
});

describe("what a digit picks", () => {
  it("is the choice with that number in the question", () => {
    expect(pickOf(viewOf("side"), "side", "2")).toEqual({ of: "side", side: "axis" });
    expect(pickOf(viewOf("side"), "side", "3")).toEqual({ of: "side", side: "watch" });
    expect(pickOf(viewOf("class"), "class", "2")).toEqual({ of: "class", cls: "medic" });
    expect(pickOf(viewOf("start"), "start", "1")).toEqual({ of: "start", id: viewOf("start").starts[0]!.id });
  });

  it("goes on from the first weapons to the second ones", () => {
    const view = viewOf("weapon", SOLDIER, newcomer({ cls: "soldier", levels: VETERAN }));
    expect(pickOf(view, "weapon", "1")).toEqual({ of: "first", id: view.firsts[0]!.id });
    expect(pickOf(view, "weapon", String(view.firsts.length + 1))).toEqual({ of: "second", id: view.seconds[0]!.id });
  });

  it("is nothing for what is locked or not there", () => {
    const shut = newcomer({ strings: { [CS.toggles]: "256" } });
    expect(pickOf(viewOf("side", ENGINEER, shut), "side", "2")).toBeNull();
    expect(pickOf(viewOf("side"), "side", "4")).toBeNull();
    expect(pickOf(viewOf("side"), "side", "0")).toBeNull();
    expect(pickOf(viewOf("side"), "side", "K")).toBeNull();
  });
});

describe("what a pick changes", () => {
  it("is the one thing, and what hangs on it", () => {
    expect(withPick(ENGINEER, { of: "side", side: "axis" })).toEqual({ ...ENGINEER, side: "axis", start: 0 });
    expect(withPick(ENGINEER, { of: "class", cls: "medic" })).toEqual({ ...ENGINEER, cls: "medic", first: 0 });
    expect(withPick(ENGINEER, { of: "start", id: 3 })).toEqual({ ...ENGINEER, start: 3 });
  });
  it("is nothing where it was picked already", () => {
    expect(withPick(ENGINEER, { of: "side", side: "allies" })).toEqual(ENGINEER);
    expect(withPick(ENGINEER, { of: "class", cls: "engineer" })).toEqual(ENGINEER);
  });
});

describe("where a pick leads", () => {
  const leads = (step: JoinStep, pick: JoinPick, picks = ENGINEER, state = newcomer()) =>
    afterPick(state, step, picks, pick);

  it("is the next question", () => {
    expect(leads("side", { of: "side", side: "axis" })).toMatchObject({ step: "class", picks: { side: "axis" } });
    expect(leads("side", { of: "side", side: "watch" }).step).toBe("side");
    expect(leads("class", { of: "class", cls: "medic" })).toMatchObject({ step: "weapon", picks: { cls: "medic" } });
    expect(leads("start", { of: "start", id: 2 }).step).toBe("start");
  });

  it("stays at the weapons only where the one picked leaves a second one to choose", () => {
    expect(freeSeconds(viewOf("weapon"))).toBe(1);
    expect(leads("weapon", { of: "first", id: 8 }).step).toBe("start");
    // A submachine gun beside a heavy weapon is what Heavy Weapons 4 gives, and nothing beside the submachine gun.
    const state = newcomer({ cls: "soldier", levels: { ...VETERAN, heavyweapons: 4, lightweapons: 0 } });
    const [browning, thompson] = [49, 8];
    const seconds = (first: number) => freeSeconds(joinView(state, "weapon", { ...SOLDIER, first }));
    expect([seconds(browning) > 1, seconds(thompson)]).toEqual([true, 1]);
    const from = (first: number, to: number) =>
      leads("weapon", { of: "first", id: to }, { ...SOLDIER, first }, state).step;
    expect(from(thompson, browning)).toBe("weapon");
    expect(from(browning, thompson)).toBe("start");
    expect(leads("weapon", { of: "second", id: 35 }, SOLDIER, state).step).toBe("start");
  });
});

describe("what a key does", () => {
  const act = (
    key: string,
    step: JoinStep = "class",
    more: { repeat?: boolean; closes?: boolean; other?: boolean } = {},
  ) =>
    joinAct(
      viewOf(step),
      { key, repeat: more.repeat ?? false },
      { closes: more.closes ?? true, other: more.other ?? false },
    );

  it("is to pick, to go back one question, to shut the menu or to join", () => {
    expect(act("2")).toEqual({ does: "pick", pick: { of: "class", cls: "medic" } });
    expect(act("Backspace", "start")).toEqual({ does: "step", step: "weapon" });
    expect(act("L")).toEqual({ does: "close" });
    expect(act("Enter")).toEqual({ does: "join" });
  });

  it("is nothing for a digit without a choice and at the first question, but nobody else hears it", () => {
    expect(act("9")).toEqual({ does: "taken" });
    expect(act("Backspace", "side")).toEqual({ does: "taken" });
  });

  it("is another's where the menu has no use for it", () => {
    expect(act("L", "side", { closes: false })).toBeNull();
    expect(act("Enter", "class", { other: true })).toBeNull();
    expect(act("W")).toBeNull();
  });

  it("happens once while the key is held", () => {
    for (const key of ["1", "Enter", "Backspace", "L"])
      expect(act(key, "class", { repeat: true }), key).toEqual({ does: "taken" });
    expect(act("W", "class", { repeat: true })).toBeNull();
  });
});

describe("what came of a wish that was sent", () => {
  it("is done once nothing is left to send", () => {
    expect(answerTo(matchOf({}), ENGINEER, 0, 0)).toEqual({ is: "done" });
  });

  it("is refused with the server's words", () => {
    const said = withLine(newcomer(), { is: "centre", text: "Engineer is not available! Choose another class!" });
    expect(answerTo(said, ENGINEER, 0, 100)).toMatchObject({
      is: "refused",
      said: expect.stringContaining("Engineer"),
    });
    // Said before the wish went out: it is about another one.
    expect(answerTo(said, ENGINEER, said.centre!.key, 100)).toEqual({ is: "waits" });
  });

  it("waits for a moment, and then tells that nothing came", () => {
    expect(answerTo(newcomer(), ENGINEER, 0, 100)).toEqual({ is: "waits" });
    expect(answerTo(newcomer(), ENGINEER, 0, ANSWER_MS)).toMatchObject({ is: "refused" });
    // On the side one asked for: good enough.
    expect(answerTo(matchOf({}), { ...ENGINEER, cls: "medic", first: 8 }, 0, ANSWER_MS)).toEqual({ is: "done" });
  });
});
