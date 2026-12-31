import { describe, expect, it } from "vitest";
import { newsView } from "./feed";
import { type Match, withEvent } from "./match";
import { pickupOf } from "./pickup";
import { matchOf } from "./preview/scene";

describe("what one picks up", () => {
  it("is told by what it is, in our words", () => {
    expect(pickupOf(2, 2, "a 9mm")).toEqual({ kind: 8, text: "Picked up ammunition", supplies: true });
    expect(pickupOf(1, 12, "an Ammo Pack")).toMatchObject({ kind: 8, supplies: true });
    expect(pickupOf(4, 0, "a Health Pack")).toMatchObject({ kind: 9, text: "Picked up health", supplies: false });
    expect(pickupOf(1, 8, "a Thompson")).toMatchObject({ kind: 10, text: "Picked up: Thompson" });
    expect(pickupOf(8, 0, "an Objective")).toMatchObject({ kind: 5, text: "You carry an objective now" });
  });

  it("keeps the game's words for what ours don't know", () => {
    expect(pickupOf(1, 200, "a Lamp")).toMatchObject({ kind: 10, text: "Picked up a Lamp" });
    expect(pickupOf(0, 0, "")).toMatchObject({ kind: 4, text: "Picked up something" });
  });

  it("shows among the news, and the same again is no new line but stays longer", () => {
    const takes = (state: Match, type: number, weapon: number) => withEvent(state, "pickup", 5, type, weapon, 0, "");
    const later = (state: Match, ms: number): Match => ({ ...state, time: state.time + ms });
    let state = takes(matchOf({}), 4, 0);
    const [first] = newsView(state);
    expect(first).toMatchObject({ sign: "medkit", text: "Picked up health", big: false });
    state = takes(later(state, 3000), 1, 8);
    state = takes(later(state, 1000), 4, 0);
    // The last one lies last, under the key it had.
    expect(newsView(state).map(({ sign, key }) => [sign, key === first!.key])).toEqual([
      ["lightweapons", false],
      ["medkit", true],
    ]);
    expect(newsView(later(state, 6500))).toMatchObject([{ text: "Picked up health" }]);
    expect(newsView(takes(later(state, 8000), 4, 0))[0]!.key).not.toBe(first!.key);
  });
});
