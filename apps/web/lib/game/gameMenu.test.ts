import { describe, expect, it } from "vitest";
import { SPEC } from "./engine/spectator";
import { escapeIn, focusOn, leftBy, matchLine, menuFocus, menuItems, menuNote, panelFocus } from "./gameMenu";
import { initialState } from "./match/state";

describe("the Esc menu's items", () => {
  const plain = {
    fullscreen: false,
    picture: false,
    crosshair: false,
    radar: false,
    music: false,
    unstuck: false,
    admin: false,
    invite: false,
    quit: false,
  };

  it("always has Resume first and Leave server", () => {
    expect(menuItems(plain)).toEqual(["resume", "fullscreen", "leave"]);
  });

  it("offers full screen out of it, and the way out while in it", () => {
    expect(menuItems({ ...plain, fullscreen: true })).toEqual(["resume", "exitFullscreen", "leave"]);
  });

  it("leaves full screen out where the browser has none for pages", () => {
    expect(menuItems({ ...plain, fullscreen: null })).toEqual(["resume", "leave"]);
  });

  it("offers music where the mode has it, and a way out where it can close a player in", () => {
    expect(menuItems({ ...plain, radar: true, music: true, unstuck: true })).toEqual([
      "resume",
      "fullscreen",
      "radar",
      "music",
      "unstuck",
      "leave",
    ]);
  });

  it("adds the admin bar for admins, the invite link where the client has one, and Quit in the app, in order", () => {
    expect(
      menuItems({
        fullscreen: false,
        picture: true,
        crosshair: false,
        radar: false,
        music: false,
        unstuck: false,
        admin: true,
        invite: true,
        quit: true,
      }),
    ).toEqual(["resume", "fullscreen", "picture", "admin", "invite", "leave", "quit"]);
    expect(menuItems({ ...plain, invite: true })).toEqual(["resume", "fullscreen", "invite", "leave"]);
  });

  it("offers the radar where the game has ours, after the picture, and goes back to its tile from its panel", () => {
    expect(menuItems({ ...plain, picture: true, radar: true })).toEqual([
      "resume",
      "fullscreen",
      "picture",
      "radar",
      "leave",
    ]);
    expect(focusOn("tiles", "radar")).toBe("control");
    expect(focusOn("radar", "tiles")).toBe("radar");
    expect(focusOn("music", "tiles")).toBe("music");
  });
});

describe("the line under the Esc menu", () => {
  it("says the browser took Esc where it keeps it, and that holding Esc left where the page keeps it", () => {
    expect(menuNote({ fullscreen: false, locksEsc: false, left: leftBy(false) })).toBe("browserTookEsc");
    expect(menuNote({ fullscreen: false, locksEsc: false, left: leftBy(true) })).toBe("heldEsc");
  });

  it("says how to leave full screen while the page keeps Esc in it", () => {
    expect(menuNote({ fullscreen: true, locksEsc: true, left: null })).toBe("holdToLeave");
    // Without the lock, Esc couldn't have opened the menu in full screen: nothing to say.
    expect(menuNote({ fullscreen: true, locksEsc: false, left: null })).toBeNull();
  });

  it("says nothing in a window the player chose", () => {
    expect(menuNote({ fullscreen: false, locksEsc: false, left: null })).toBeNull();
  });

  it("goes by now, not by how full screen ended before", () => {
    // Full screen again from the menu, with the old reason still about.
    expect(menuNote({ fullscreen: true, locksEsc: true, left: "browser" })).toBe("holdToLeave");
  });
});

describe("focus in the Esc menu", () => {
  it("steps through the items with the arrows, round the ends", () => {
    expect(menuFocus("ArrowDown", false, 0, 4)).toBe(1);
    expect(menuFocus("ArrowRight", false, 3, 4)).toBe(0);
    expect(menuFocus("ArrowUp", false, 0, 4)).toBe(3);
    expect(menuFocus("ArrowLeft", false, 2, 4)).toBe(1);
  });

  it("jumps to the ends with Home and End", () => {
    expect(menuFocus("Home", false, 2, 4)).toBe(0);
    expect(menuFocus("End", false, 0, 4)).toBe(3);
  });

  it("keeps Tab inside the menu", () => {
    expect(menuFocus("Tab", false, 3, 4)).toBe(0);
    expect(menuFocus("Tab", true, 0, 4)).toBe(3);
  });

  it("starts from the first or the last when nothing in the menu has focus", () => {
    expect(menuFocus("ArrowDown", false, -1, 4)).toBe(0);
    expect(menuFocus("ArrowUp", false, -1, 4)).toBe(3);
    expect(menuFocus("Tab", true, -1, 4)).toBe(3);
  });

  it("leaves other keys, and an empty menu, alone", () => {
    expect(menuFocus("Enter", false, 0, 4)).toBeNull();
    expect(menuFocus("KeyW", false, 0, 4)).toBeNull();
    expect(menuFocus("ArrowDown", false, -1, 0)).toBeNull();
  });
});

describe("the Esc menu's live line", () => {
  const now = 1_000_000;
  const match = initialState();
  const state = {
    ...match,
    hud: { ...match.hud, roundEndsAt: now + 142_000 },
    teams: { T: 3, CT: 5 },
  };

  it("uses the same warmup countdown as the HUD", () => {
    expect(matchLine({ ...state, hud: { ...state.hud, warmupSeconds: 81 } }, now).clock).toBe("WARMUP 1:21");
  });

  it("has the round clock, the score and our health while we play", () => {
    expect(matchLine(state, now)).toEqual({
      clock: "2:22",
      sides: [
        { name: "T", score: 3 },
        { name: "CT", score: 5 },
      ],
      health: 100,
    });
  });

  it("leaves the health out while dead or watching", () => {
    expect(matchLine({ ...state, hud: { ...state.hud, health: 0 } }, now).health).toBeNull();
    expect(matchLine({ ...state, spectator: { ...state.spectator, mode: SPEC.inEye } }, now).health).toBeNull();
  });

  it("names Zombie Plague's sides as it does", () => {
    const zombie = { ...state, zombie: {} } as typeof state;
    expect(matchLine(zombie, now).sides.map((s) => s.name)).toEqual(["Zombies", "Humans"]);
  });
});

describe("the Picture item", () => {
  const plain = {
    fullscreen: false,
    picture: false,
    crosshair: false,
    radar: false,
    music: false,
    unstuck: false,
    admin: false,
    invite: false,
    quit: false,
  };
  it("comes after full screen and before the admin bar, only when the game runs", () => {
    expect(menuItems({ ...plain, picture: true })).toEqual(["resume", "fullscreen", "picture", "leave"]);
    expect(menuItems({ ...plain, picture: true, admin: true })).toEqual([
      "resume",
      "fullscreen",
      "picture",
      "admin",
      "leave",
    ]);
  });
});

describe("the Crosshair item", () => {
  it("comes after the picture, in a game whose crosshair our HUD draws", () => {
    const now = {
      fullscreen: null,
      picture: true,
      crosshair: true,
      radar: false,
      music: false,
      unstuck: false,
      admin: true,
      invite: false,
      quit: false,
    };
    expect(menuItems(now)).toEqual(["resume", "picture", "crosshair", "admin", "leave"]);
    expect(menuItems({ ...now, crosshair: false })).not.toContain("crosshair");
  });
});

describe("keys in a panel", () => {
  it("moves between the controls with Up, Down and Tab, round the ends", () => {
    expect(panelFocus("ArrowDown", false, 0, 3)).toBe(1);
    expect(panelFocus("ArrowDown", false, 2, 3)).toBe(0);
    expect(panelFocus("ArrowUp", false, 0, 3)).toBe(2);
    expect(panelFocus("Tab", false, 2, 3)).toBe(0);
    expect(panelFocus("Tab", true, 0, 3)).toBe(2);
  });

  it("leaves the horizontal arrows, Home, End and Page keys to the control", () => {
    for (const key of ["ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"])
      expect(panelFocus(key, false, 0, 3)).toBeNull();
  });

  it("has Esc go back to the tiles, and close the menu from them", () => {
    expect(escapeIn(true)).toBe("back");
    expect(escapeIn(false)).toBe("toggle");
  });
});

describe("what takes focus", () => {
  it("is Resume as the menu opens, so Enter goes back to the game", () => {
    expect(focusOn(null, "tiles")).toBe("resume");
  });

  it("is a panel's first control, and the panel's own tile on the way back", () => {
    expect(focusOn("tiles", "picture")).toBe("control");
    expect(focusOn("picture", "tiles")).toBe("picture");
    expect(focusOn("tiles", "crosshair")).toBe("control");
    expect(focusOn("crosshair", "tiles")).toBe("crosshair");
  });
});
