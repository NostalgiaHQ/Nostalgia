import { describe, expect, it } from "vitest";
import { centreView, gainsView, killsView, lastFeat, newsView, promotionView } from "./feed";
import { type Match, withEvent, withLine } from "./match";
import { matchOf } from "./preview/scene";
import { allTalk, talkView } from "./talk";
import { readVoiceList } from "./voiceList";

const start = matchOf({});
const died = (means: number, who: number, by: number, head = 0, state: Match = start) =>
  withEvent(state, "death", means, who, by, head, "");
const popup = (kind: number, how: number, text: string, state: Match = start) =>
  withEvent(state, "popup", kind, how, 0, 0, text);
const after = (state: Match, ms: number): Match => ({ ...state, time: state.time + ms });
const call = (more: object = {}) =>
  withLine(start, {
    is: "call",
    from: 1,
    to: "side",
    id: "Medic",
    random: 0.6,
    recording: -1,
    own: "",
    at: null,
    silent: false,
    ...more,
  });

describe("who died by what", () => {
  it("names both with the weapon", () => {
    expect(killsView(died(9, 8, 0, 1))).toMatchObject([
      {
        by: { name: "You", side: "allies", you: true },
        who: { name: "Brandt", side: "axis" },
        weapon: { name: "Thompson" },
        head: true,
        teamKill: false,
        words: "",
      },
    ]);
    expect(killsView(died(9, 1, 0))).toMatchObject([{ teamKill: true }]);
  });

  it("says what somebody did to themselves", () => {
    expect(killsView(died(32, 8, -1))).toMatchObject([{ by: null, words: "fell too far" }]);
    expect(killsView(died(22, 8, 8))).toMatchObject([
      { by: null, words: "blew themselves up", weapon: { name: "Dynamite" } },
    ]);
  });

  it("goes after a while, and shows the last few of many", () => {
    expect(killsView(after(died(9, 8, 0), 7000))).toEqual([]);
    let state = start;
    for (let i = 0; i < 9; i++) state = died(9, 8, 0, 0, state);
    expect(killsView(state)).toHaveLength(5);
    // One who has left is nobody the page can name.
    expect(killsView(died(9, 55, 0))).toEqual([]);
  });
});

describe("the match's news", () => {
  it("have the sign of what happened, large for an objective", () => {
    expect(newsView(popup(0, 0, "Dynamite planted"))).toMatchObject([{ sign: "dynamite", big: true }]);
    expect(newsView(popup(0, 1, "Dynamite defused"))).toMatchObject([{ sign: "dynamiteOff", big: true }]);
    expect(newsView(popup(14, 0, "Fox joined"))).toMatchObject([{ sign: "team", big: false }]);
    expect(newsView(popup(99, 0, "Something"))).toMatchObject([{ sign: "flag", big: false }]);
  });

  it("give the end what the match was won by", () => {
    const state = popup(14, 0, "Fox left", popup(13, 0, "Both guns are down"));
    expect(lastFeat(state, start.time)).toBe("Both guns are down");
    expect(lastFeat(state, state.time + 1)).toBe("");
    expect(lastFeat(start, 0)).toBe("");
    expect(lastFeat(popup(6, 1, "The fuel dump has been destroyed."), 0)).toBe("The fuel dump has been destroyed.");
  });

  it("give the end nothing that ends no match", () => {
    for (const [kind, how, text] of [
      [0, 0, "Planted at the wall."],
      [0, 1, "Defused at the wall."],
      [1, 0, "The bridge has been constructed."],
      [5, 1, "Allies have stolen the gold!"],
      [6, 0, "The tank has been damaged."],
    ] as const)
      expect(lastFeat(popup(kind, how, text), 0), text).toBe("");
  });

  it("tell XP won, and the last new level or rank", () => {
    const won = withLine(start, { is: "gain", skill: "firstaid", points: 4, reason: "Revived" });
    expect(gainsView(won)).toMatchObject([{ name: "First Aid", points: 4, reason: "Revived" }]);
    const promoted = (skill: "engineering" | null): Match => ({
      ...start,
      promotions: [{ key: 1, at: start.time, skill, level: 2 }],
    });
    expect(promotionView(promoted("engineering"))).toMatchObject({
      sign: "engineering",
      title: "Engineering, level 2:",
      text: "arms and defuses faster",
      rank: null,
    });
    expect(promotionView(promoted(null))).toMatchObject({
      title: "Corporal",
      text: "Your new rank",
      rank: { level: 2 },
    });
    expect(promotionView(after(promoted(null), 6000))).toBeNull();
  });

  it("have the server's lines in the middle for a moment", () => {
    const state = withLine(withLine(start, { is: "centre", text: "Wait" }), { is: "banner", text: "Hello" });
    expect(centreView(state)).toMatchObject({ line: { text: "Wait" }, banner: { text: "Hello" }, near: null });
    expect(centreView(after(state, 5000))).toMatchObject({ line: null, banner: { text: "Hello" } });
    expect(centreView(withEvent(start, "near", 0, 0, 0, 0, "You are near the gate")).near).toBe(
      "You are near the gate",
    );
  });
});

describe("what people say", () => {
  it("shows who, to whom, and where they were", () => {
    const state = withLine(start, { is: "chat", from: 2, to: "side", name: "", text: "here", at: [4500, 2500, 0] });
    expect(talkView(state)).toMatchObject([
      { from: { name: "Reyes", side: "allies" }, to: "side", text: "here", voice: false, sign: "chat", square: "D 4" },
    ]);
  });

  it("names one who has left by what they said, and the server by nothing", () => {
    const said = (from: number, name: string) =>
      talkView(withLine(start, { is: "chat", from, to: "all", name, text: "bye", at: null }))[0]!.from;
    expect(said(55, "Fox")).toMatchObject({ name: "Fox", side: null });
    expect(said(-1, "")).toBeNull();
  });

  it("has the game's words for a call, the caller's own, or ours", () => {
    const list = readVoiceList('english\nMedic\n{\n a.wav "One"\n b.wav "Two"\n}\n');
    const voices = { axis: new Map(), allies: list };
    expect(talkView(call())[0]).toMatchObject({ text: "Medic", voice: true, sign: "medic" });
    expect(talkView({ ...call(), voices })[0]!.text).toBe("Two");
    expect(talkView({ ...call({ recording: 0 }), voices })[0]!.text).toBe("One");
    expect(talkView({ ...call({ own: "Over here" }), voices })[0]!.text).toBe("Over here");
    expect(talkView(call({ id: "Unknown" }))[0]).toMatchObject({ text: "Unknown", sign: "voice" });
  });

  it("goes from the match after a while, and is all there at the end", () => {
    const state = after(call(), 10_000);
    expect(talkView(state)).toEqual([]);
    expect(allTalk(state)).toHaveLength(1);
  });
});
