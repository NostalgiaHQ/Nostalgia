import { describe, expect, it } from "vitest";
import { written } from "../hud/pieces";
import type { PersonView, TalkView } from "../hud/view";
import { deedsOf, factsOf, isCrowded, lastTalk, percent, talkRoom } from "./tables";

const person = (more: Partial<PersonView> = {}): PersonView => ({
  client: 0,
  name: "You",
  side: "allies",
  cls: "engineer",
  rank: null,
  xp: 41,
  kills: 11,
  assists: 4,
  deaths: 9,
  gibs: 1,
  ownKills: 1,
  teamKills: 0,
  minutes: 17,
  accuracy: 0.271,
  damage: 1480,
  taken: 1120,
  skills: [],
  weapons: [],
  body: null,
  ...more,
});

describe("the numbers of a match in words", () => {
  it("are written for reading", () => {
    expect(written(1480)).toBe("1,480");
    expect(percent(0.271)).toBe("27 %");
    expect(percent(null)).toBe("–");
  });

  it("name what somebody did", () => {
    expect(factsOf(person()).map(([word, value]) => `${word} ${value}`)).toEqual([
      "Kills 11",
      "Deaths 9",
      "Helped 4",
      "Accuracy 27 %",
      "Damage 1,480",
      "Taken 1,120",
    ]);
    expect(factsOf(person({ damage: null }))[4]).toEqual(["Damage", "–"]);
  });

  it("tell the rest in a sentence", () => {
    expect(deedsOf(person(), true)).toBe("In 17 min: 1 body blown up, killed yourself once, no team kills");
    expect(deedsOf(person({ minutes: 0, gibs: 0, ownKills: 3, teamKills: 2 }), false)).toBe(
      "No bodies blown up, killed themselves 3 times, 2 team kills",
    );
    expect(deedsOf(person({ ownKills: 0 }), false)).toBe(
      "In 17 min: 1 body blown up, never killed themselves, no team kills",
    );
  });
});

describe("what fits", () => {
  it("puts the lines closer for a full side", () => {
    const side = (count: number) => ({ rows: Array.from({ length: count }) });
    expect(isCrowded([side(8), side(10)])).toBe(false);
    expect(isCrowded([side(8), side(16)])).toBe(true);
  });

  it("shows the last things said, as many as there is room for", () => {
    const talk = [1, 2, 3].map((key) => ({ key }) as TalkView);
    expect(lastTalk(talk, 2).map(({ key }) => key)).toEqual([2, 3]);
    expect(lastTalk(talk, 0)).toEqual([]);
    expect(talkRoom("wide", "all", false)).toBeGreaterThan(talkRoom("wide", "all", true));
    expect(talkRoom("low", "all", true)).toBe(0);
  });
});
