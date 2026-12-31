import { describe, expect, it } from "vitest";
import {
  bloodCommand,
  CUSTOM_START,
  drawSize,
  fewerPixels,
  Graphics,
  graphicsCommands,
  pixelRatioFor,
  PROFILE_NAMES,
  profileOf,
  PROFILES,
} from "./graphics";

describe("the resolution the engine draws at", () => {
  it("draws the chosen height, never more pixels than the screen has", () => {
    // A 1440 by 900 window on a Retina screen has 2880 by 1800 pixels.
    expect(pixelRatioFor("720", 900, 2)).toBe(0.8);
    expect(drawSize("720", 1440, 900, 2)).toEqual({ width: 1152, height: 720 });
    expect(drawSize("1080", 1440, 900, 2)).toEqual({ width: 1728, height: 1080 });
    expect(drawSize("native", 1440, 900, 2)).toEqual({ width: 2880, height: 1800 });
    // A 1080p screen at 1x has no 1440 to give.
    expect(pixelRatioFor("1440", 1080, 1)).toBe(1);
  });

  it("falls back on the screen's own ratio when the window has no height or the ratio is broken", () => {
    expect(pixelRatioFor("720", 0, 2)).toBe(2);
    expect(pixelRatioFor("720", Number.NaN, 2)).toBe(2);
    // A broken screen ratio counts as 1.
    expect(pixelRatioFor("native", 900, 0)).toBe(1);
    expect(pixelRatioFor("720", 900, Number.POSITIVE_INFINITY)).toBe(0.8);
  });

  it("says how many fewer pixels than Native it draws", () => {
    expect(fewerPixels("720", 1440, 900, 2)).toBeCloseTo(6.25);
    expect(fewerPixels("native", 1440, 900, 2)).toBe(1);
    expect(fewerPixels("1440", 1920, 1080, 1)).toBe(1);
    // A phone held upright: 720 is a little under its 844.
    expect(fewerPixels("720", 390, 844, 1)).toBeGreaterThan(1);
  });
});

describe("graphics settings", () => {
  it("turns every setting into the console command the engine reads", () => {
    expect(graphicsCommands(PROFILES.performance)).toEqual([
      "gl_msaa 0",
      "gl_anisotropy 1",
      "r_dynamic 0",
      "r_decals 50",
      "cl_shadows 0",
      "cl_weapon_sparks 0",
      "cl_weapon_wallpuff 0",
      "cl_gunsmoke 0",
      "cl_weather 0",
      "cl_corpsestay 10",
      "cl_minmodels 1",
      'setinfo _blood ""',
    ]);
    expect(graphicsCommands(PROFILES.best)).toEqual([
      "gl_msaa 1",
      "gl_anisotropy 16",
      "r_dynamic 1",
      "r_decals 4096",
      "cl_shadows 1",
      "cl_weapon_sparks 1",
      "cl_weapon_wallpuff 1",
      "cl_gunsmoke 1",
      "cl_weather 1",
      "cl_corpsestay 600",
      "cl_minmodels 0",
      'setinfo _blood ""',
    ]);
  });

  it("recommends Performance's effects off at 1080p, anti-aliased, with sharp textures and every player in their own model", () => {
    expect(graphicsCommands(PROFILES.recommended)).toEqual([
      "gl_msaa 1",
      "gl_anisotropy 16",
      "r_dynamic 0",
      "r_decals 50",
      "cl_shadows 0",
      "cl_weapon_sparks 0",
      "cl_weapon_wallpuff 0",
      "cl_gunsmoke 0",
      "cl_weather 0",
      "cl_corpsestay 10",
      "cl_minmodels 0",
      'setinfo _blood ""',
    ]);
    expect(PROFILES.recommended).toEqual({
      ...PROFILES.performance,
      resolution: "1080",
      antialias: true,
      anisotropy: 16,
      minModels: false,
      turbo: false,
    });
    // The first card, and the one a new profile starts on.
    expect(PROFILE_NAMES[0]).toBe("recommended");
  });

  it("gives each game only its own client's settings", () => {
    const engine = ["gl_msaa 1", "gl_anisotropy 16", "r_dynamic 0", "r_decals 50"];
    expect(graphicsCommands(PROFILES.recommended, "valve")).toEqual(engine);
    expect(graphicsCommands(PROFILES.recommended, "dod")).toEqual([
      ...engine,
      "gl_vbo 0",
      "cl_numshotrubble 0",
      "cl_particlefx 1",
      "cl_corpsestay 10",
    ]);
    expect(graphicsCommands(PROFILES.best, "dod").slice(4)).toEqual([
      "gl_vbo 0",
      "cl_numshotrubble 5",
      "cl_particlefx 2",
      "cl_corpsestay 600",
    ]);
  });

  it("starts with Turbo FPS off, on in Performance alone, and reads older settings as off", () => {
    expect(graphicsCommands(PROFILES.performance, "dod")).toContain("gl_vbo 1");
    expect([PROFILES.recommended.turbo, PROFILES.best.turbo, CUSTOM_START.turbo]).toEqual([false, false, false]);
    expect(graphicsCommands({ ...PROFILES.recommended, turbo: true }, "dod")).toContain("gl_vbo 1");
    const { turbo: _, ...older } = CUSTOM_START;
    expect(Graphics.parse(older)).toEqual(CUSTOM_START);
    // Counter-Strike's heavy maps ask for it themselves (mapSettings.ts).
    expect(graphicsCommands(PROFILES.performance).join()).not.toContain("gl_vbo");
  });

  it("never turns off Day of Defeat's smoke from blasts, which hides players", () => {
    for (const profile of Object.values(PROFILES))
      expect(graphicsCommands(profile, "dod")).not.toContain("cl_particlefx 0");
  });

  it("draws Best at every pixel with multisampling, the quality preset", () => {
    expect(PROFILES.best).toMatchObject({ resolution: "native", antialias: true });
  });

  it("can keep no bullet holes or blood at all", () => {
    expect(Graphics.parse({ ...PROFILES.best, decals: 0 }).decals).toBe(0);
    expect(graphicsCommands({ ...PROFILES.best, decals: 0 })).toContain("r_decals 0");
  });

  it("draws one model per team on Performance and every model on Best, and reads older settings as one per team", () => {
    expect([PROFILES.performance.minModels, PROFILES.best.minModels, CUSTOM_START.minModels]).toEqual([
      true,
      false,
      true,
    ]);
    const { minModels: _, ...older } = CUSTOM_START;
    expect(Graphics.parse(older)).toEqual(CUSTOM_START);
    expect(graphicsCommands({ ...PROFILES.best, minModels: true })).toContain("cl_minmodels 1");
  });

  it("sends the player's blood choice as the userinfo the server's blood plugin reads", () => {
    expect(bloodCommand("off")).toBe("setinfo _blood 0");
    expect(bloodCommand("on")).toBe("setinfo _blood 1");
    // The server's choice clears a choice set earlier in the same engine.
    expect(bloodCommand("server")).toBe('setinfo _blood ""');
    expect(graphicsCommands({ ...PROFILES.performance, blood: "off" })).toContain("setinfo _blood 0");
  });

  it("leaves blood to the server in every profile, and reads older settings without it as the server's choice", () => {
    expect([PROFILES.recommended.blood, PROFILES.performance.blood, PROFILES.best.blood, CUSTOM_START.blood]).toEqual([
      "server",
      "server",
      "server",
      "server",
    ]);
    const { blood: _, ...older } = CUSTOM_START;
    expect(Graphics.parse(older)).toEqual(CUSTOM_START);
    expect(Graphics.parse({ ...CUSTOM_START, blood: "gore" }).blood).toBe("server");
    expect(profileOf({ ...PROFILES.performance, blood: "off" })).toBe("custom");
  });

  it("names the profile a mix of settings is", () => {
    expect(profileOf({ ...PROFILES.recommended })).toBe("recommended");
    expect(profileOf({ ...PROFILES.recommended, anisotropy: 4 })).toBe("custom");
    expect(profileOf({ ...PROFILES.performance })).toBe("performance");
    expect(profileOf({ ...PROFILES.best })).toBe("best");
    expect(profileOf(CUSTOM_START)).toBe("custom");
    expect(profileOf({ ...PROFILES.best, shadows: false })).toBe("custom");
  });
});
