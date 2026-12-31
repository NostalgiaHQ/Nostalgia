// What a player chooses before joining (design/play-setup.html, option A): name, spray, crosshair, mouse
// sensitivity, the weapon in their hands, a graphics profile and the settings under it, brightness and the frame rate
// (design/picture-settings.html, option A), the FPS counter, the radar's size and shape, its luck roulette and the chat's emoticons. Kept in the browser
// between visits, read back with Zod, and turned into the console commands a join runs. Pure, so it is unit tested.
import { checkPlayerName, type WebMod } from "@nostalgia/protocol";
import { z } from "zod";
import { FlagChoice } from "../country";
import { GAME_CLIENTS } from "../gameClients";
import { Crosshair, crosshairCommands, DEFAULT_CROSSHAIR } from "./crosshair";
import { CUSTOM_START, Graphics, graphicsCommands, PROFILE_NAMES, PROFILES, type Profile } from "./graphics";
import { DEFAULT_HANDS, Hands, handsCommands } from "./hands";
import { DEFAULT_PICTURE, mouseCommands, Picture, pictureCommands, SENSITIVITY, Sensitivity } from "./picture";
import { DEFAULT_RADAR_STYLE, RadarStyle } from "./radarStyle";
import { DEFAULT_SPRAY, Spray } from "./spray";
import { DEFAULT_SUIT_CROSSHAIR, SuitCrosshair } from "./suitCrosshair";

export type PlaySetup = {
  name: string;
  /** Public scoreboard flag. Automatic country lookup by default. */
  flag: string;
  spray: Spray;
  /** Counter-Strike's. */
  crosshair: Crosshair;
  /** Half-Life's (suitCrosshair.ts). */
  suitCrosshair: SuitCrosshair;
  /** Counter-Strike's radar: its size and shape (radarStyle.ts). */
  radar: RadarStyle;
  profile: Profile;
  /** The settings in use: a profile's, or the player's own. */
  graphics: Graphics;
  /** The player's own mix, kept while a profile is picked, for when they pick Custom again. */
  custom: Graphics;
  /** The HUD's FPS counter (components/game/overlay/FpsCounter), which Shift+F or F8 also turns on and off. */
  fps: boolean;
  /** The radar's luck roulette between rounds (lib/game/match/radarTv): just for fun, so it can be turned off. */
  roulette: boolean;
  /** Emoticons in the chat show as pictures (packages/theme/src/emotes). */
  emotes: boolean;
  /** Mouse sensitivity (picture.ts). */
  sensitivity: number;
  /** Brightness and frame rate (picture.ts): taste, so a graphics profile leaves them as they are. */
  picture: Picture;
  /** The weapon in the player's hands (hands.ts): taste too. */
  hands: Hands;
};

export function defaultSetup(name: string): PlaySetup {
  return {
    name,
    flag: "auto",
    spray: DEFAULT_SPRAY,
    crosshair: DEFAULT_CROSSHAIR,
    suitCrosshair: DEFAULT_SUIT_CROSSHAIR,
    radar: DEFAULT_RADAR_STYLE,
    profile: "recommended",
    graphics: { ...PROFILES.recommended },
    custom: { ...CUSTOM_START },
    fps: false,
    roulette: true,
    emotes: true,
    sensitivity: SENSITIVITY.start,
    picture: { ...DEFAULT_PICTURE },
    hands: { ...DEFAULT_HANDS },
  };
}

// Each part falls back on its own, so one stale or broken part doesn't throw away the rest.
const Stored = z.object({
  flag: FlagChoice.optional().catch(undefined),
  spray: Spray.optional().catch(undefined),
  crosshair: Crosshair.optional().catch(undefined),
  suitCrosshair: SuitCrosshair.optional().catch(undefined),
  radar: RadarStyle.optional().catch(undefined),
  profile: z.enum(PROFILE_NAMES).optional().catch(undefined),
  custom: Graphics.optional().catch(undefined),
  fps: z.boolean().optional().catch(undefined),
  roulette: z.boolean().optional().catch(undefined),
  emotes: z.boolean().optional().catch(undefined),
  sensitivity: Sensitivity.optional().catch(undefined),
  picture: Picture.optional().catch(undefined),
  hands: Hands.optional().catch(undefined),
});

/** The setup as kept, everything but the name: the page keeps the name on its own, a player profile beside it. */
export type StoredSetup = Pick<
  PlaySetup,
  | "flag"
  | "spray"
  | "crosshair"
  | "suitCrosshair"
  | "radar"
  | "profile"
  | "custom"
  | "fps"
  | "roulette"
  | "emotes"
  | "sensitivity"
  | "picture"
  | "hands"
>;

export function storedSetup({
  flag,
  spray,
  crosshair,
  suitCrosshair,
  radar,
  profile,
  custom,
  fps,
  roulette,
  emotes,
  sensitivity,
  picture,
  hands,
}: PlaySetup): StoredSetup {
  return {
    flag,
    spray,
    crosshair,
    suitCrosshair,
    radar,
    profile,
    custom,
    fps,
    roulette,
    emotes,
    sensitivity,
    picture,
    hands,
  };
}

/** A kept setup read back part by part (a part it can't read gets its default), with `name`. */
export function parseSetup(raw: unknown, name: string): PlaySetup {
  const fallback = defaultSetup(name);
  const parsed = Stored.safeParse(raw);
  if (!parsed.success) return fallback;
  const kept = parsed.data;
  const custom = kept.custom ?? fallback.custom;
  const profile = kept.profile ?? fallback.profile;
  return {
    name,
    flag: kept.flag ?? fallback.flag,
    spray: kept.spray ?? fallback.spray,
    crosshair: kept.crosshair ?? fallback.crosshair,
    suitCrosshair: kept.suitCrosshair ?? fallback.suitCrosshair,
    radar: kept.radar ?? fallback.radar,
    profile,
    graphics: profile === "custom" ? { ...custom } : { ...PROFILES[profile] },
    custom,
    fps: kept.fps ?? fallback.fps,
    roulette: kept.roulette ?? fallback.roulette,
    emotes: kept.emotes ?? fallback.emotes,
    sensitivity: kept.sensitivity ?? fallback.sensitivity,
    picture: kept.picture ?? fallback.picture,
    hands: kept.hands ?? fallback.hands,
  };
}

/** The setup kept under `key`, or the defaults, with `name` (the page keeps the name on its own). */
export function readSetup(storage: Storage | null, key: string, name: string): PlaySetup {
  let raw: unknown;
  try {
    raw = JSON.parse(storage?.getItem(key) ?? "null");
  } catch {
    return defaultSetup(name);
  }
  return parseSetup(raw, name);
}

/** Keeps the setup under `key`, except the name. A full or refused storage only means choosing again next time. */
export function writeSetup(storage: Storage | null, key: string, setup: PlaySetup): void {
  try {
    storage?.setItem(key, JSON.stringify(storedSetup(setup)));
  } catch {
    // Nothing to keep it in.
  }
}

/** Picks a profile: its settings, or the player's own mix for Custom. */
export function withProfile(setup: PlaySetup, profile: Profile): PlaySetup {
  return { ...setup, profile, graphics: profile === "custom" ? { ...setup.custom } : { ...PROFILES[profile] } };
}

/** Changes one setting, which makes the settings the player's own. */
export function withSetting<K extends keyof Graphics>(setup: PlaySetup, key: K, value: Graphics[K]): PlaySetup {
  const graphics = { ...setup.graphics, [key]: value };
  return { ...setup, profile: "custom", graphics, custom: { ...graphics } };
}

/** Changes the picture (brightness, gamma, frame rate) and nothing else: no preset is left, as in the setup screen. */
export function withPicture(setup: PlaySetup, picture: Picture): PlaySetup {
  return { ...setup, picture: { ...picture } };
}

/** Why the name can't be used, or undefined when it can. */
export function nameProblem(name: string): string | undefined {
  const check = checkPlayerName(name);
  return check.ok ? undefined : check.error;
}

/**
 * Console commands for the setup, run before connecting: the crosshair, the graphics settings, brightness, the frame
 * rate, mouse sensitivity, the weapon in the player's hands, and the spray the page wrote to logos/remapped.png (`sprayFile`), which the engine sends the
 * server as the player's. The engine's own FPS text stays off, whatever the setup: it draws under the kill feed, and
 * the HUD has its own counter.
 */
export function setupCommands(setup: PlaySetup, sprayFile: boolean, mod: WebMod = "cstrike"): string[] {
  const { crosshair, fpsCounter } = GAME_CLIENTS[mod];
  return [
    // Our HUD draws the suit's and turns the game's own off as it starts; the engine keeps that between visits. Day of
    // Defeat's client looks after its own.
    ...(crosshair === "crosshair" ? crosshairCommands(setup.crosshair) : crosshair ? ["crosshair 1"] : []),
    ...graphicsCommands(setup.graphics, mod),
    ...pictureCommands(setup.picture),
    ...mouseCommands(setup.sensitivity),
    ...handsCommands(setup.hands, mod),
    // The page's own counter is part of the screens it draws over the game. Without one, the engine's shows.
    `cl_showfps ${!fpsCounter && setup.fps ? 1 : 0}`,
    ...(sprayFile ? ["cl_logoext png"] : []),
  ];
}
