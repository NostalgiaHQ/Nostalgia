import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NOT_STARTED, type GameView } from "@/lib/shared/screen";
import { GameScene, type GameSceneProps } from "./GameScene";
import { JoinCard } from "./JoinCard";
import { SetupForm } from "./SetupForm";
import { isLost } from "./useLostFocus";

const nothing = () => {};
const exit = { href: "../", label: "Back to the server" };

describe("the page while no game shows", () => {
  const scene = (view: Partial<GameView>, more: Partial<GameSceneProps["screen"]> = {}) =>
    renderToStaticMarkup(
      createElement(
        GameScene,
        {
          game: "Quake III Arena",
          server: { name: "Railgun Lounge", map: "q3dm17", players: 3, slots: 16, modeName: "Free for All" },
          map: "q3dm17",
          picture: null,
          exit,
          links: null,
          screen: {
            session: {},
            view: { ...NOT_STARTED, ...view },
            ask: { kind: "open" },
            submit: () => undefined,
            now: { map: "q3dm17", players: 3 },
            setup: { name: "BunnyHop" },
            leave: nothing,
            ...more,
          },
        },
        "the game's own card",
      ),
    );

  it("has the game's own card until Play, then the wait", () => {
    expect(scene({}, { session: null })).toContain("the game&#x27;s own card");
    const waits = scene({ step: "map" });
    expect(waits).not.toContain("own card");
    expect(waits).toContain("Joining as BunnyHop");
  });

  it("says of a game that never began that it didn't start", () => {
    const reason = "The server is full.";
    expect(scene({ step: "ended", reason })).toMatch(/The game didn&#x27;t start.*The server is full\..*Play again/s);
    expect(scene({ step: "ended", reason, played: true })).toContain("The game has ended");
  });
});

describe("the setup's card", () => {
  const form = (name: string, inGame: (typed: string) => string | null, full: number | null = null) =>
    renderToStaticMarkup(createElement(SetupForm, { name, longest: 35, inGame, full, onPlay: nothing }));

  it("shows the name as others will see it, where that is another", () => {
    expect(form("Jürgen", () => "Jurgen")).toMatch(/aria-describedby="([^"]+)".*<small id="\1">Others see: Jurgen</s);
    expect(form("Jurgen ", () => "Jurgen")).not.toContain("Others see");
  });

  it("has nothing to play with when no name is left", () => {
    const html = form("Ярик", () => null);
    expect(html).toMatch(/role="alert">Use letters from A to Z/);
    expect(html).toMatch(/<button type="submit"[^>]* disabled/);
  });
});

describe("the card of the wait", () => {
  const files = { received: 62_000_000, total: 247_000_000, download: 247_000_000, name: "pak0.pk3" };
  const card = (view: Partial<GameView>) =>
    renderToStaticMarkup(
      createElement(JoinCard, {
        view: { ...NOT_STARTED, ...view },
        server: "Lounge",
        map: "q3dm17",
        onCancel: nothing,
      }),
    );

  it("can take the focus on its title, and tells a screen reader how far it is", () => {
    const html = card({ step: "files", files });
    expect(html).toContain('<h2 tabindex="-1">Downloading game files</h2>');
    expect(html).toMatch(/role="status">25% of the game files are here</);
  });

  it("names no pack and no speed while the device keeps one", () => {
    const html = card({ step: "files", files: { ...files, name: null } });
    expect(html).toContain("Getting the files ready");
    expect(html).not.toContain("a second");
  });
});

it("the focus is lost once what had it is gone", () => {
  const body = {} as HTMLElement;
  expect([isLost({ activeElement: body, body }), isLost({ activeElement: null, body })]).toEqual([true, true]);
  expect(isLost({ activeElement: {} as Element, body })).toBe(false);
});
