import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultSetup } from "@/lib/game/setup/setup";
import { SetupMenu } from "./SetupMenu";

const nothing = () => {};
const props = {
  profile: {
    id: "ace",
    setup: defaultSetup("Ace"),
    avatar: { kind: "initials", colour: "sand" },
    password: { kind: "none" },
    created: 1,
    used: 1,
  },
  name: "Ace",
  onSection: nothing,
  onEdit: nothing,
  radar: true,
  crosshair: true,
} as const;
/** The headings and the sections, in the order they're read. */
const menu = (html: string) =>
  [...html.matchAll(/<h3>([^<]*)<\/h3>|<\/svg>([^<]+)<\/button>/g)].map((m) => (m[1] ? `# ${m[1]}` : m[2]));

describe("the setup window's sections", () => {
  it("are one game's alone on the play page, with no heading", () => {
    const html = renderToStaticMarkup(createElement(SetupMenu, { ...props, section: "Profile" }));
    expect(menu(html)).toEqual(["Profile", "Spray", "Crosshair", "Radar", "Controls", "Display", "Effects"]);
  });

  it("leave the radar out where the game has none of ours", () => {
    const html = renderToStaticMarkup(createElement(SetupMenu, { ...props, section: "Profile", radar: false }));
    expect(menu(html)).toEqual(["Profile", "Spray", "Crosshair", "Controls", "Display", "Effects"]);
  });

  it("leave out the crosshair where the game has none to choose", () => {
    const html = renderToStaticMarkup(
      createElement(SetupMenu, { ...props, section: "Profile", radar: false, crosshair: false }),
    );
    expect(menu(html)).toEqual(["Profile", "Spray", "Controls", "Display", "Effects"]);
  });

  it("come under each game's name where a profile plays more", () => {
    const game = { section: "Game settings", panel: null };
    const others = {
      own: "Counter-Strike 1.6",
      games: [
        { ...game, place: "game:quake3" as const, name: "Quake III Arena" },
        { ...game, place: "game:et" as const, name: "Enemy Territory" },
      ],
    };
    const html = renderToStaticMarkup(createElement(SetupMenu, { ...props, section: "game:et", others }));
    expect(menu(html)).toEqual([
      "Profile",
      "# Counter-Strike 1.6",
      "Spray",
      "Crosshair",
      "Radar",
      "Controls",
      "Display",
      "Effects",
      "# Quake III Arena",
      "Game settings",
      "# Enemy Territory",
      "Game settings",
    ]);
    // Only the one that shows is pressed: the last.
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(
      /aria-pressed="true" tabindex="0"><svg(?:(?!<\/button>).)*<\/svg>Game settings<\/button><\/nav>/,
    );
  });
});
