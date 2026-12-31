import { describe, expect, it } from "vitest";
import { joinView } from "../join";
import type { Match } from "../match";
import { teamView } from "../team";
import { voiceView } from "../voice";
import { votesView } from "../votes";
import { addressOf, isMenu, MENUS, MOMENTS, readAddress } from "./address";
import { previewHud } from "./hud";
import { type MenuOpen, moved, sceneOf } from "./moments";
import { SCENE } from "./scene";
import { townPicture } from "./town";

const VIEWS: readonly { view: string; is: string }[] = [
  ...MOMENTS.map((view) => ({ view, is: "" })),
  ...Object.entries(MENUS).flatMap(([view, states]) => states.map((is) => ({ view, is }))),
];

describe("the preview's address", () => {
  it("goes there and back for every view", () => {
    for (const { view, is } of VIEWS)
      for (const more of [{}, { back: "snow", friends: "5", men: "16", long: "1", moves: "1" }]) {
        const address = readAddress({ view, is, ...more });
        expect(address).toMatchObject({ view, is });
        expect(readAddress(Object.fromEntries(new URLSearchParams(addressOf(address))))).toEqual(address);
      }
  });

  it("takes the first of each list for what it does not know", () => {
    const first = { view: "play", is: "", back: "sand", friends: 3, men: 8, long: false, moves: false };
    expect(readAddress({})).toEqual(first);
    expect(readAddress({ view: "nothing", is: "x", back: "?", friends: "9" })).toEqual(first);
    expect(readAddress({ view: ["join", "wait"], is: "toString" })).toMatchObject({ view: "join", is: "side" });
    expect([isMenu("toString"), isMenu("chart")]).toEqual([false, true]);
  });
});

describe("every moment", () => {
  it.each(MOMENTS)("of a match, $0, has the HUD's parts and no menu", (view) => {
    const { match, open } = sceneOf(readAddress({ view }));
    const { parts } = previewHud(match);
    expect(Object.values(parts).filter((part) => part.get() === undefined)).toEqual([]);
    expect([parts.clock.get().phase, open]).toEqual(["play", null]);
  });

  /** What a menu draws, as a list that isn't empty. */
  const drawn = (match: Match, open: MenuOpen): readonly unknown[] => {
    const { parts } = previewHud(match);
    switch (open.menu) {
      case "ask":
        return [parts.ask.get(), parts.down.get()].filter(Boolean);
      case "join":
        return joinView(match, open.step, open.picks).trail;
      case "wait":
        return [parts.wait.get()].filter(Boolean);
      case "voice":
        return voiceView(match, open.list).rows;
      case "team":
        return teamView(match, open.list).rows;
      case "vote":
        return votesView(match, open.list).rows;
      default:
        return [parts[open.menu].get()].filter(Boolean);
    }
  };
  it.each(VIEWS.filter(({ is }) => is))("of the menus, $view $is, has what its drawing needs", ({ view, is }) => {
    const { match, open } = sceneOf(readAddress({ view, is }));
    expect(open?.menu).toBe(view);
    expect(drawn(match, open!).length).toBeGreaterThan(0);
  });

  it("asks the question of joining the address names", () => {
    const steps = MENUS.join.map((is) => sceneOf(readAddress({ view: "join", is })));
    for (const { match, open } of steps) {
      const { step, picks } = open as Extract<MenuOpen, { menu: "join" }>;
      expect(joinView(match, step, picks).step).toBe(step);
    }
  });

  it("shows as many mates and players as the address says, with long names", () => {
    const { match } = sceneOf(readAddress({ view: "play", friends: "5", men: "16", long: "1" }));
    const { parts } = previewHud(match);
    const { mates } = parts.fireteam.get()!;
    expect(mates).toHaveLength(5);
    expect(Math.max(...mates.map(({ name }) => name.length))).toBeGreaterThan(12);
    expect(parts.scores.get()!.sides.map(({ rows }) => rows.length)).toEqual([16, 16]);
  });

  it("moves on: the player turns and walks, and the rest stays", () => {
    const { match } = sceneOf(readAddress({ view: "play" }));
    const { parts, match: store } = previewHud(match);
    const [own, live] = [parts.own.get(), parts.live.get()];
    store.update(() => moved(match, 3));
    expect(parts.own.get()).toBe(own);
    expect(parts.live.get().heading).not.toBe(live.heading);
    expect(parts.live.get().at).not.toEqual(live.at);
    // Once around, one is back.
    expect(moved(match, 15).numbers).toMatchObject({ x: match.numbers!.x, y: match.numbers!.y });
  });

  it("hears what one asks of the server", () => {
    const sent: (readonly string[])[] = [];
    const hud = previewHud(sceneOf(readAddress({ view: "ask", is: "invite" })).match, (orders) => sent.push(orders));
    hud.answer(true);
    hud.send(["ready"]);
    expect(sent).toEqual([["vote yes"], ["ready"]]);
    expect(hud.parts.ask.get()?.answers ?? null).toBeNull();
  });
});

describe("the preview's town", () => {
  it("is our own drawing, and not a file", () => {
    expect(townPicture()).toMatch(/^data:image\/svg\+xml/);
    expect(SCENE.on).toBe("allies");
  });
});
