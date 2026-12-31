import { describe, expect, it } from "vitest";
import { CS } from "./config";
import type { Line } from "./lines";
import {
  fireteamOf,
  initialMatch,
  type Match,
  ownSide,
  playerOf,
  withAnswer,
  withConfig,
  withEvent,
  withHitsAsked,
  withHud,
  withLine,
  withMarks,
} from "./match";
import { callsNow } from "./fireteam";
import type { HudNumbers } from "./numbers";
import { YOU } from "./preview/people";
import { bitsOf, matchOf } from "./preview/scene";
import { allTalk, talkView } from "./talk";

const later = (state: Match, ms: number, numbers: Partial<HudNumbers> = {}): Match =>
  withHud(state, { ...state.numbers!, time: state.time + ms, ...numbers });
const said = (text: string): Line => ({ is: "news", text, kind: 4 });

describe("the match", () => {
  it("begins with nobody and nothing", () => {
    const state = initialMatch();
    expect([ownSide(state), playerOf(state, 0), fireteamOf(state, 0)]).toEqual([null, null, null]);
  });

  it("forgets the map before with a new one, but not what was said", () => {
    let state = withLine(matchOf({}), { is: "chat", from: 1, to: "all", name: "Fox", text: "hello", at: null });
    state = withConfig(state, -1, "next");
    expect(state).toMatchObject({ map: null, numbers: null, scores: null, grenades: null });
    expect([state.players.size, state.strings.size, state.talk.length]).toEqual([0, 0, 1]);
  });

  describe("on a new map", () => {
    const chat = (text: string): Line => ({ is: "chat", from: 1, to: "all", name: "Fox", text, at: null });
    const ammo: Line = {
      is: "call",
      from: 1,
      to: "side",
      id: "NeedAmmo",
      random: 0,
      recording: -1,
      own: "",
      at: null,
      silent: false,
    };
    const texts = (list: readonly { text: string }[]) => list.map(({ text }) => text);
    const { numbers } = matchOf({});
    /** The next map, whose server time is `time` in its first picture. */
    const onNext = (state: Match, time: number, lines: readonly Line[] = []): Match =>
      withHud(lines.reduce(withLine, withConfig(state, -1, "next")), { ...numbers!, time });

    it("shows nothing that was said on the one before, whether its time starts over or goes on", () => {
      const before = withLine(withLine({ ...matchOf({}), time: 1_200_000 }, chat("hello")), ammo);
      expect([texts(talkView(before)).length, callsNow(before, 1, undefined)]).toEqual([2, "ammo"]);
      for (const start of [400, 1_200_050]) {
        let state = onNext(before, start);
        for (const ms of [0, 5000, 600_000]) {
          state = withHud(state, { ...numbers!, time: start + ms });
          expect(talkView(state), `${start} and ${ms}`).toEqual([]);
          expect(callsNow(state, 1, undefined)).toBeNull();
        }
        // The list of all that was said still has it.
        expect(allTalk(state)).toHaveLength(2);
      }
    });

    it("shows what came with its first picture, for as long as anything else", () => {
      const start = 900_000;
      const state = onNext(initialMatch(), start, [chat("welcome"), { is: "centre", text: "Get ready" }]);
      expect(texts(talkView(state))).toEqual(["welcome"]);
      expect(state.centre).toMatchObject({ text: "Get ready", at: start });
      expect(talkView(withHud(state, { ...numbers!, time: start + 60_000 }))).toEqual([]);
    });
  });

  it("follows players as their texts change, and forgets who left", () => {
    let state = withConfig(initialMatch(), CS.players + 7, "\\n\\Fox\\t\\2\\c\\1\\s\\0000000");
    expect(playerOf(state, 7)).toMatchObject({ name: "Fox", cls: "medic" });
    state = withConfig(state, CS.players + 7, "");
    expect(playerOf(state, 7)).toBeNull();
  });

  it("names a fireteam anew when its leader's text comes after its own", () => {
    let state = withConfig(initialMatch(), CS.fireteams, "\\id\\0\\l\\7\\p\\0\\c\\0000000000000080");
    expect(state.fireteams[0]!.name).toBe("Able");
    state = withConfig(state, CS.players + 7, "\\n\\Fox\\t\\1");
    expect(fireteamOf(state, 7)!.name).toBe("Anton");
  });

  it("tells of a new level and a new rank of one's own, and of nobody else's", () => {
    const state = matchOf({});
    const text = state.strings.get(CS.players + YOU)!;
    const better = text.replace(/\\s\\\d+/, "\\s\\1200200").replace(/\\r\\\d+/, "\\r\\2");
    expect(better).not.toBe(text);
    const next = withConfig(state, CS.players + YOU, better);
    expect(next.promotions).toMatchObject([
      { skill: "engineering", level: 2 },
      { skill: null, level: 2 },
    ]);
    const mate = state.strings.get(CS.players + 1)!.replace(/\\s\\\d+/, "\\s\\4444444");
    expect(withConfig(state, CS.players + 1, mate).promotions).toEqual([]);
  });

  it("keeps the last of what happened, each with its own key", () => {
    let state = initialMatch();
    for (let i = 0; i < 60; i++) state = withEvent({ ...state, time: i * 2000 }, "death", 9, 1, 2, 0, "");
    expect(state.deaths).toHaveLength(40);
    expect(new Set(state.deaths.map(({ key }) => key)).size).toBe(40);
  });

  it("says a line once that comes as news and as a popup", () => {
    let state = withEvent(initialMatch(), "popup", 13, 0, 0, 0, "The gate is open");
    state = withLine(state, said("The gate is open"));
    expect(state.news).toHaveLength(1);
    expect(withLine({ ...state, time: state.time + 1500 }, said("The gate is open")).news).toHaveLength(2);
  });

  it("keeps the marks' own objects while they say the same", () => {
    const state = matchOf({});
    const again = withMarks(state, structuredClone(state.marks) as typeof state.marks);
    expect(again.marks.marks).toBe(state.marks.marks);
    expect(again.marks.mates).not.toBe(state.marks.mates);
  });
});

describe("hand grenades", () => {
  const [held] = bitsOf([4]);

  it("are what one starts with", () => {
    const waits = later({ ...matchOf({}), grenades: 0 }, 50, { moveFlags: 16384 });
    // Engineering 1: eight.
    expect(later(waits, 50, { moveFlags: 0 }).grenades).toBe(8);
    // What one sees while waiting is a mate's game.
    const sees = later({ ...matchOf({}), grenades: 0 }, 50, { moveFlags: 16384, client: 1 });
    expect(later(sees, 50, { moveFlags: 0, client: YOU }).grenades).toBe(8);
  });

  it("are counted while one is in the hand", () => {
    const state = later(matchOf({}), 50, { weapon: 9, picked: 9, clip: 3, reserve: -1 });
    expect(state.grenades).toBe(3);
    expect(later(state, 50, { weapon: 8, picked: 8, clip: 30, reserve: 60 }).grenades).toBe(3);
  });

  it("are not the rounds of the gun that is being put away", () => {
    const state = later(matchOf({}), 50, { picked: 9 });
    expect(state.grenades).toBe(4);
    // The weapon has changed, and the server's rounds come a moment later.
    expect(later(state, 50, { weapon: 9, clip: 22, reserve: 60 }).grenades).toBe(4);
  });

  it("are not known after ammunition came, and none when the last is gone", () => {
    const state = matchOf({});
    expect(withEvent(state, "pickup", 5, 2, 0, 0, "").grenades).toBeNull();
    expect(withEvent(state, "pickup", 5, 1, 8, 0, "").grenades).toBe(4);
    expect(later(state, 50, { reserve: 90 }).grenades).toBeNull();
    expect(later(state, 50, { usableLow: 0, weaponsLow: held }).grenades).toBe(0);
    expect(later(state, 50, { weaponsLow: 0 }).grenades).toBe(0);
  });

  it("are not known of whom one watches", () => {
    expect(later(matchOf({}), 50, { client: 1 }).grenades).toBeNull();
  });
});

describe("questions and answers", () => {
  const asks = (state: Match) => withLine(state, { is: "question", about: "invite", client: 1, by: -1 });

  it("keeps the last question of each kind, and what one said to it", () => {
    const state = asks(asks(initialMatch()));
    expect(state.asked).toHaveLength(1);
    const { key } = state.asked[0]!;
    expect(withAnswer(state, key, false).asked[0]!.said).toBe("no");
    expect(withAnswer(state, null, true).voted).toBe("yes");
  });

  it("ends a question with its answer, which is news unless one gave it", () => {
    const state = asks(initialMatch());
    const sent = withLine(state, { is: "answer", about: "invite", answer: "refused" });
    expect(sent.asked).toEqual([]);
    expect(sent.answered).toMatchObject({ about: "invite", answer: "refused" });
    expect(withLine(state, { is: "answer", about: "invite", answer: "answered" }).answered).toBeNull();
  });

  it("forgets what one voted with the next vote", () => {
    const voted = withAnswer(initialMatch(), null, true);
    expect(withConfig(voted, CS.voteTime, "5000").voted).toBeNull();
    expect(withConfig(voted, CS.voteYes, "3").voted).toBe("yes");
  });
});

describe("the server's lists", () => {
  it("puts the second part of the scores to the first", () => {
    const score = { client: 1, xp: 5, ping: 20, minutes: 1, carries: false, ready: false, bot: false, lives: null };
    let state = withLine(initialMatch(), { is: "scores", first: true, axis: 1, allies: 2, list: [score] });
    state = withLine(state, { is: "scores", first: false, axis: 0, allies: 0, list: [{ ...score, client: 40 }] });
    expect(state.scores).toMatchObject({ axis: 1, allies: 2, list: [{ client: 1 }, { client: 40 }] });
  });

  it("numbers what everybody did over both parts", () => {
    const deeds = { kills: 1, assists: 0, deaths: 0, gibs: 0, ownKills: 0, teamKills: 0 };
    let state = withConfig(initialMatch(), CS.rules, "\\sv_maxclients\\20");
    state = withLine(state, { is: "deeds", first: true, list: [deeds] });
    state = withLine(state, { is: "deeds", first: false, list: [{ ...deeds, kills: 7 }] });
    expect(state.end.deeds.get(0)!.kills).toBe(1);
    expect(state.end.deeds.get(10)!.kills).toBe(7);
  });

  it("knows whose hits came: one's own first, then who was asked for", () => {
    const hits = { head: 1, arms: 0, body: 0, legs: 0, weapons: [] };
    let state = withLine(matchOf({ over: true }), { is: "hits", hits });
    expect([...state.end.hits.keys()]).toEqual([YOU]);
    state = withLine(withHitsAsked(state, 9), { is: "hits", hits: { ...hits, head: 5 } });
    expect(state.end.hits.get(9)!.head).toBe(5);
    expect(state.end.asked).toEqual([]);
  });

  it("starts again with a restart: the levels as they are now are those it began with", () => {
    const state = withLine(withEvent(matchOf({}), "death", 9, 1, 2, 0, ""), { is: "restart" });
    expect(state).toMatchObject({ deaths: [], scores: null });
    expect(state.began.get(YOU)).toEqual(playerOf(state, YOU)!.skills);
  });
});
