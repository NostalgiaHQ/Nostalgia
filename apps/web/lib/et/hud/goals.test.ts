import { describe, expect, it } from "vitest";
import { CLASS_NAMES } from "./classes";
import { CS } from "./config";
import { goalsView } from "./goals";
import { defender, viewer } from "./known";
import { withMarks } from "./match";
import { matchOf, type Scene } from "./preview/scene";
import { type Deed, placeSign, stepFor, VERBS } from "./steps";

const goalsOf = (scene: Partial<Scene>, of?: "axis" | "allies" | "watch") => goalsView(matchOf(scene), of).goals;
const byNumber = (scene: Partial<Scene>, number: number, of?: "axis" | "allies") =>
  goalsOf(scene, of).find((goal) => goal.number === number)!;

describe("the match's objectives", () => {
  it("begin with the one to do now, then those that count, then what is useful", () => {
    expect(goalsOf({}).map(({ number, state, counts }) => [number, state, counts])).toEqual([
      [2, "now", true],
      [1, "done", true],
      [3, "open", true],
      [4, "open", true],
      [5, "open", false],
      [6, "open", false],
      [7, "open", false],
    ]);
  });

  it("say what to do there and what it means for one's class", () => {
    expect(byNumber({}, 2)).toMatchObject({ sign: "wall", name: "Old City wall", verb: "Blow up" });
    expect(byNumber({}, 2).step).toBe(stepFor("blowUp", "engineer"));
    expect(byNumber({ cls: "medic" }, 2).step).toBe(stepFor("blowUp", "medic"));
    expect(byNumber({}, 5)).toMatchObject({ verb: "Build", counts: false });
    // Done: there is nothing to do.
    expect(byNumber({}, 1)).toMatchObject({ verb: "", step: "" });
  });

  it("are told from the other side as well", () => {
    expect(byNumber({}, 2, "axis")).toMatchObject({ verb: "Defend", state: "now" });
    expect(byNumber({}, 1, "axis")).toMatchObject({ state: "failed" });
    expect(goalsView(matchOf({}), "axis").task).not.toBe(goalsView(matchOf({}), "allies").task);
  });

  it("are those of the attackers for one who watches, without steps", () => {
    const state = matchOf({ on: null });
    expect([defender(state), viewer(state)]).toEqual(["axis", "allies"]);
    expect(goalsView(state).goals.every(({ step }) => step === "")).toBe(true);
    expect(defender(matchOf({ strings: { [CS.objectives]: "\\d\\1" } }))).toBe("allies");
  });

  it("stand for the vehicle where barriers in its way have the same number", () => {
    const place = (flags: number, name: string) => `\\s\\${flags}\\x\\0\\y\\0\\o\\16\\n\\${name}`;
    const strings = { [CS.places]: place(0, "Barrier"), [CS.places + 4]: place(10, "Heavy") };
    const state = matchOf({ strings });
    const { goals } = goalsView(withMarks(state, { ...state.marks, marks: [] }));
    expect(goals.find(({ number }) => number === 5)).toMatchObject({ name: "Heavy", sign: "tank", verb: "Escort" });
  });

  it("don't ask to build what the others are to be kept from", () => {
    const post = {
      [CS.places]: "\\s\\64\\x\\0\\y\\0\\o\\48\\n\\Command post",
      [CS.places + 4]: "",
      [CS.places + 5]: "",
    };
    const state = matchOf({ strings: post });
    const lines = (text: string) => ({ allies: ["Secondary objective:", text], axis: ["Secondary objective:", text] });
    const objectives = state.map!.objectives.with(4, lines("Set up a post.")).with(5, lines("Prevent the Axis' post."));
    const { goals } = goalsView({ ...state, map: { ...state.map!, objectives } });
    expect(goals.filter(({ number }) => number === 5 || number === 6).map(({ verb }) => verb)).toEqual([
      "Build",
      "Defend",
    ]);
  });

  it("take their name from the map's text where the server names no place", () => {
    const state = matchOf({ strings: Object.fromEntries([0, 1, 2].map((i) => [CS.places + i, ""])) });
    const [goal] = goalsView(state).goals.filter(({ number }) => number === 1);
    expect(goal).toMatchObject({ at: null, sign: "flag", verb: "" });
    expect(goal!.name.length).toBeLessThanOrEqual(44);
    expect(goal!.name).not.toMatch(/\.$/);
  });
});

describe("what to do", () => {
  it("has words for every class", () => {
    const deeds = (Object.keys(VERBS) as Deed[]).filter((deed) => deed !== "none");
    const steps = deeds.flatMap((deed) => CLASS_NAMES.map((cls) => stepFor(deed, cls)));
    expect(steps.filter((step) => !step.endsWith("."))).toEqual([]);
  });

  it("lets Covert Ops do it where a satchel is enough", () => {
    expect(stepFor("blowUp", "covertops", true)).toMatch(/satchel/);
    expect(stepFor("blowUp", "engineer", true)).toBe(stepFor("blowUp", "engineer"));
  });

  it("has a sign by the place's name", () => {
    const none = { post: false, cabinet: false, build: false, destroy: false };
    const signs = ["Main gate", "Old City wall", "Water pump", "North gun", "Truck", "Tank", "Gold crate"];
    expect(signs.map((name) => placeSign(name, none))).toEqual([
      "door",
      "wall",
      "pump",
      "gun",
      "truck",
      "tank",
      "documents",
    ]);
    expect(placeSign("x", { ...none, destroy: true })).toBe("breach");
    expect(placeSign("x", { ...none, build: true })).toBe("build");
    expect(placeSign("Allied wall", { ...none, post: true })).toBe("post");
  });
});
