import { describe, expect, it } from "vitest";
import { DEFAULT_SUIT_CROSSHAIR as OWN } from "../setup/suitCrosshair";
import { RELOAD_SLOT } from "./cannon";
import { HIDE } from "./client";
import { crosshairFor, crosshairOf } from "./crosshair";
import { applySuit, initialSuit, type Suit, withNumbers } from "./state";

const GUNS = ["9mmhandgun", "357", "9mmAR", "shotgun", "crossbow", "rpg", "gauss", "egon", "hornetgun"];
const BARE = ["crowbar", "handgrenade", "satchel", "tripmine", "snark"];
const pathOf = (weapon: string, settings = OWN, zoomed = false) =>
  crosshairFor(settings, `weapon_${weapon}`, { zoomed })?.path;

const holding = (weapon: string): Suit => {
  const data = { id: 9, name: weapon, slot: 3, position: 1, ammo: null, second: null };
  const listed = applySuit(initialSuit(), { name: "WeaponList", data }, 0);
  return applySuit(listed, { name: "CurWeapon", data: { state: 1, id: 9, clip: -1 } }, 0);
};

describe("Half-Life's crosshair", () => {
  it("has each gun's own shape, by the names the server gives them", () => {
    expect(new Set(GUNS.map((gun) => pathOf(gun))).size).toBe(GUNS.length);
    expect(pathOf("9mmAR")).not.toBe(pathOf("a_weapon_we_do_not_know"));
    expect(pathOf("a_weapon_we_do_not_know")).toBeDefined();
  });

  it("is a dot for what the game has none for, or nothing where the player wants none", () => {
    for (const weapon of BARE) {
      expect(pathOf(weapon)).toBe("M0 0h0");
      expect(pathOf(weapon, { ...OWN, bare: false })).toBeUndefined();
      expect(pathOf(weapon, { ...OWN, shape: "dot", bare: false })).toBeUndefined();
    }
    expect(pathOf("shotgun", { ...OWN, bare: false })).toBeDefined();
  });

  it("is one shape for every weapon once the player picks one, zoomed or not", () => {
    const cross = { ...OWN, shape: "cross" } as const;
    expect(new Set([...GUNS, ...BARE].flatMap((w) => [pathOf(w, cross), pathOf(w, cross, true)])).size).toBe(1);
  });

  it("changes to the scope's marks while the server narrows the view", () => {
    const suit = holding("weapon_crossbow");
    const zoom = (fov: number) => applySuit(suit, { name: "SetFOV", data: { fov } }, 0);
    expect(crosshairOf(OWN, zoom(20))?.path).toBe(pathOf("crossbow", OWN, true));
    expect(crosshairOf(OWN, zoom(20))?.path).not.toBe(pathOf("crossbow"));
    for (const usual of [0, 90]) expect(crosshairOf(OWN, zoom(usual))?.path).toBe(pathOf("crossbow"));
  });

  it("grows with its size, but not into Instagib's ring", () => {
    const large = { ...OWN, size: "large" } as const;
    const suit = holding("weapon_gauss");
    const scale = (settings: typeof OWN, at: Suit) => crosshairOf(settings, at)!.scale;
    expect(scale(large, suit)).toBeGreaterThan(scale(OWN, suit));
    const instagib = applySuit(suit, { name: "StatusValue", data: { index: RELOAD_SLOT, value: 1000 } }, 0);
    expect(scale(large, instagib)).toBe(scale(OWN, instagib));
  });

  it("goes with the weapon, and while the server hides the weapons", () => {
    expect(crosshairOf(OWN, initialSuit())).toBeNull();
    const suit = holding("weapon_357");
    expect(crosshairOf(OWN, suit)).not.toBeNull();
    expect(crosshairOf(OWN, withNumbers(suit, { ...suit.numbers, hidden: HIDE.weapons }))).toBeNull();
  });
});
