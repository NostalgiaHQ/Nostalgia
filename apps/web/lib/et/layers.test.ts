import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DownView } from "./hud/view";
import {
  asked,
  closed,
  coversHud,
  type Facts,
  factsOf,
  givingUpBy,
  hasKeys,
  interrupted,
  joinedAs,
  type Layers,
  mayShutJoin,
  NO_LAYERS,
  NOWHERE,
  pressed,
  released,
  settled,
  showsWait,
  upKey,
} from "./layers";
import { initialMatch } from "./hud/match";
import { sceneOf } from "./hud/preview/moments";
import { readAddress } from "./hud/preview/address";
import { hearerOf, hearersFor } from "./hud/saying";
import { gameKey } from "./keys";
import { menuKey } from "./menus/keys";

const plays: Facts = { known: true, plays: true, waits: false, over: false, votes: true };
const none: Facts = { ...plays, plays: false, votes: false };
const over: Facts = { ...plays, over: true, votes: false };
const open = (layer: Layers["open"], watches = false): Layers => ({ open: layer, watches });
const press = (key: string, layers = NO_LAYERS, facts = plays, repeat = false) => pressed(layers, key, repeat, facts);

describe("joining", () => {
  it("opens by itself once somebody has no side, and not before the game has said so", () => {
    expect(settled(NO_LAYERS, NOWHERE).open).toBeNull();
    expect(settled(NO_LAYERS, none).open).toEqual({ is: "join", step: null });
    expect(settled(NO_LAYERS, plays)).toBe(NO_LAYERS);
  });

  it("stays as it is while it is open, so its answers are kept", () => {
    const now = open({ is: "join", step: "class" });
    expect(settled(now, none)).toBe(now);
    expect(settled(now, plays)).toBe(now);
  });

  it("asks nobody who chose to watch, until they have been on a side again", () => {
    const watching = joinedAs(settled(NO_LAYERS, none), "watch");
    expect(settled(watching, none)).toBe(watching);
    const back = settled(watching, plays);
    expect(back.watches).toBe(false);
    // The server took them off the side.
    expect(settled(back, none).open).toEqual({ is: "join", step: null });
  });

  it("can be shut only by who has somewhere to go back to", () => {
    const asks = settled(NO_LAYERS, none);
    expect(mayShutJoin(asks, none)).toBe(false);
    expect(press("Escape", asks, none)).toBeNull();
    expect(press("Escape", open({ is: "join", step: null }))).toEqual(NO_LAYERS);
    expect(press("Escape", open({ is: "join", step: null }, true), none)).toEqual(open(null, true));
  });

  it("begins at the question of its key, and at the side for who has none", () => {
    expect(["L", "J", "P", "I"].map((key) => press(key)?.open)).toEqual(
      [null, "side", "class", "start"].map((step) => ({ is: "join", step })),
    );
    expect(press("P", open(null, true), none)?.open).toEqual({ is: "join", step: null });
  });
});

describe("a key", () => {
  it("shows the scores and the large map while it is held", () => {
    const scores = press("Tab")!;
    expect(scores.open).toEqual({ is: "scores", held: true });
    // The keyboard says it again and again, and nobody else may hear it.
    expect(press("Tab", scores, plays, true)).toBe(scores);
    expect(released(scores, "G")).toBe(scores);
    expect(released(scores, "Tab")).toEqual(NO_LAYERS);
    const chart = press("G", scores)!;
    expect(chart.open).toEqual({ is: "chart", held: true });
    expect(released(chart, "Tab")).toBe(chart);
    expect(released(chart, null)).toEqual(NO_LAYERS);
  });

  it("is known as it comes up, whatever is held beside it", () => {
    expect(upKey({ code: "Tab", key: "Tab" })).toBe("Tab");
    expect(upKey({ code: "KeyG", key: "g" })).toBe("G");
  });

  it("opens the lists, and the one of the fireteam for who may have one", () => {
    expect(press("V")?.open).toEqual({ is: "list", list: "voice" });
    expect(press("Z", press("V")!)?.open).toEqual({ is: "list", list: "fireteam" });
    expect(press("V", open(null, true), none)?.open).toEqual({ is: "list", list: "voice" });
    expect(press("Z", open(null, true), none)).toBeNull();
  });

  it("goes on to the game where it is nobody's", () => {
    for (const key of ["W", "Escape", "F1", "T", "1"]) expect(press(key), key).toBeNull();
    for (const key of ["Tab", "G", "V", "L"]) {
      expect(press(key, NO_LAYERS, NOWHERE), key).toBeNull();
      expect(press(key, NO_LAYERS, over), key).toBeNull();
      expect(press(key, open({ is: "join", step: null })), key).toBeNull();
    }
  });
});

describe("a key of another layout", () => {
  /** What a key opens for a player on a side, by its place and by what is printed on it. */
  const opens = (code: string, key: string) =>
    press(menuKey({ code, key, ctrlKey: false, metaKey: false, altKey: false })!)?.open ?? null;

  it("is the game's or the page's, never both", () => {
    for (const [layout, code, key] of [
      ["AZERTY, forward", "KeyW", "z"],
      ["AZERTY, left", "KeyA", "q"],
      ["Dvorak, reload", "KeyR", "p"],
      ["Dvorak, crouch", "KeyC", "j"],
      ["Colemak, reload", "KeyR", "p"],
    ] as const) {
      expect(gameKey(code), layout).not.toBeNull();
      expect(opens(code, key), layout).toBeNull();
    }
  });

  it("opens by its place what it opens on an English keyboard", () => {
    const all = hearersFor(true, true);
    // German: Y and Z are the other way round. One is the fireteam's list, one the chat with the side.
    expect(opens("KeyZ", "y")).toEqual({ is: "list", list: "fireteam" });
    expect(hearerOf("KeyZ", all)).toBeNull();
    expect(opens("KeyY", "z")).toBeNull();
    expect(hearerOf("KeyY", all)).toBe("side");
    // Dvorak.
    expect(opens("KeyP", "l")).toEqual({ is: "join", step: "class" });
    // Russian.
    expect(opens("KeyV", "м")).toEqual({ is: "list", list: "voice" });
  });
});

describe("what is open", () => {
  it("goes with the end of the match, and with the way to the next map", () => {
    for (const facts of [over, NOWHERE])
      for (const layer of [asked(NO_LAYERS, "join"), press("V")!, press("Tab")!])
        expect(settled(layer, facts)).toEqual(NO_LAYERS);
    // Who watches goes on watching there.
    expect(settled(open({ is: "scores", held: true }, true), NOWHERE)).toEqual(open(null, true));
  });

  it("goes with the Esc menu, but for the questions of joining", () => {
    const join = asked(NO_LAYERS, "join");
    expect(interrupted(join)).toBe(join);
    expect(interrupted(press("V")!)).toEqual(NO_LAYERS);
    expect(interrupted(asked(NO_LAYERS, "scores"))).toEqual(NO_LAYERS);
  });

  it("is a vote only while one can be called", () => {
    const vote = asked(NO_LAYERS, "vote");
    expect(settled(vote, plays)).toBe(vote);
    expect(settled(vote, { ...plays, votes: false })).toEqual(NO_LAYERS);
  });

  it("are the scores until Tab is pressed again, when the Esc menu opened them", () => {
    const scores = asked(NO_LAYERS, "scores");
    expect(released(scores, "Tab")).toBe(scores);
    expect(press("Tab", scores)).toEqual(NO_LAYERS);
    expect(press("Escape", scores)).toEqual(NO_LAYERS);
  });

  it("are the scores for who has no side too, and the questions of joining again after them", () => {
    const scores = asked(settled(NO_LAYERS, none), "scores");
    expect(settled(scores, none)).toBe(scores);
    for (const key of ["Tab", "Escape"])
      expect(settled(press(key, scores, none)!, none).open, key).toEqual({ is: "join", step: null });
    // While the key is held is a player's own way to look.
    expect(settled(open({ is: "scores", held: true }), none).open).toEqual({ is: "join", step: null });
  });

  it("takes the keys and the mouse to join and at the end, and leaves them to the game else", () => {
    const join = asked(NO_LAYERS, "join");
    expect([hasKeys(join, plays), hasKeys(NO_LAYERS, over)]).toEqual([true, true]);
    for (const layers of [NO_LAYERS, press("V")!, press("Tab")!, press("G")!])
      expect(hasKeys(layers, plays)).toBe(false);
  });

  it("covers the HUD, but for the lists beside the crosshair", () => {
    expect(coversHud(NO_LAYERS, over)).toBe(true);
    expect([asked(NO_LAYERS, "join"), press("Tab")!, press("G")!].every((one) => coversHud(one, plays))).toBe(true);
    expect([NO_LAYERS, press("V")!].some((one) => coversHud(one, plays))).toBe(false);
  });

  it("is the small list of the next start while one waits and nothing else is", () => {
    const waits = { ...plays, waits: true };
    expect(showsWait(NO_LAYERS, waits)).toBe(true);
    expect(showsWait(press("Tab")!, waits)).toBe(false);
    expect(showsWait(NO_LAYERS, plays)).toBe(false);
  });

  it("shuts", () => {
    expect(closed(press("V")!)).toEqual(NO_LAYERS);
    expect(closed(NO_LAYERS)).toBe(NO_LAYERS);
  });
});

describe("the facts of a match", () => {
  const facts = (view: string, is: string) => factsOf(sceneOf(readAddress({ view, is })).match);

  it("are none before the game has told anything", () => {
    expect(factsOf(initialMatch())).toEqual(NOWHERE);
  });

  it("tell who plays, who waits and what is over", () => {
    expect(facts("scores", "now")).toMatchObject({ known: true, plays: true, waits: false, over: false });
    expect(facts("wait", "class")).toMatchObject({ plays: true, waits: true });
    expect(facts("end", "all")).toMatchObject({ over: true, waits: false, votes: false });
  });
});

describe("giving up", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  /** Whether a player whose key was down for so long gave up. */
  const gaveUp = (way: DownView["giveUp"], held: number): boolean => {
    const giveUp = vi.fn();
    const up = givingUpBy(way, giveUp);
    vi.advanceTimersByTime(held);
    up?.();
    vi.advanceTimersByTime(5000);
    return giveUp.mock.calls.length === 1;
  };

  it("takes the shortest press", () => expect(gaveUp("press", 0)).toBe(true));
  it("takes a held key where lives are counted", () => {
    expect([gaveUp("hold", 500), gaveUp("hold", 1300)]).toEqual([false, true]);
  });
  it("can't be done with the last life, or before the game lets them", () => {
    expect([gaveUp("never", 5000), gaveUp("wait", 5000)]).toEqual([false, false]);
  });
});
