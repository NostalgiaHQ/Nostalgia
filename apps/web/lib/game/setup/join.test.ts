import { describe, expect, it, vi } from "vitest";
import { PROFILES } from "./graphics";
import { joinSetupFor } from "./join";
import { defaultSetup } from "./setup";
import { SPRAY_BYTES, sprayFile } from "./spray";

// A PNG's signature, padded to a size the engine takes.
const png = new Uint8Array(4096);
png.set([0x89, 0x50, 0x4e, 0x47]);

describe("joining with the setup", () => {
  it("only looks up an automatic flag and clears old flags on failure or opt-out", async () => {
    let calls = 0;
    const join = async (flag: string, result: string | null = "PL") => {
      const { commands } = await joinSetupFor(
        { ...defaultSetup("Viper"), flag },
        {
          canvas: { clientHeight: 900 },
          devicePixelRatio: () => 1,
          sprayPng: async () => undefined,
          detectCountry: async () => {
            calls++;
            if (result === null) throw Error("offline");
            return result;
          },
        },
      );
      return commands?.find((c) => c.startsWith("setinfo f16cc"));
    };
    expect(await join("LT")).toBe('setinfo f16cc "LT"');
    expect(await join("hidden")).toBe('setinfo f16cc ""');
    expect(await join('LT";quit')).toBe('setinfo f16cc ""');
    expect(calls).toBe(0);
    expect(await join("auto")).toBe('setinfo f16cc "PL"');
    expect(await join("auto", "XX")).toBe('setinfo f16cc ""');
    expect(await join("auto", null)).toBe('setinfo f16cc ""');
    expect(calls).toBe(3);
  });

  it("draws at the chosen resolution and sends the spray", async () => {
    const canvas = { clientHeight: 900 };
    let ratio = 2;
    const join = await joinSetupFor(defaultSetup("Viper"), {
      canvas,
      devicePixelRatio: () => ratio,
      sprayPng: async () => png,
    });
    expect(join.name).toBe("Viper");
    expect(join.display?.antialias).toBe(true);
    // Recommended draws 1080 lines on a 900-pixel window, however many the screen has.
    expect(join.display?.pixelRatio?.()).toBe(1.2);
    canvas.clientHeight = 2160;
    ratio = 1;
    expect(join.display?.pixelRatio?.()).toBe(0.5);
    expect(join.files).toEqual([{ path: sprayFile(), data: png }]);
    expect(join.commands).toContain("cl_logoext png");
  });

  it("joins without a spray when it can't be made", async () => {
    const setup = {
      ...defaultSetup("Viper"),
      graphics: { ...PROFILES.performance, resolution: "native" as const, antialias: true },
    };
    for (const sprayPng of [
      async () => undefined,
      async () => Promise.reject(new Error("no canvas")),
      // The engine ignores sprays outside its sizes.
      async () => png.subarray(0, SPRAY_BYTES.min - 1),
      async () => new Uint8Array(SPRAY_BYTES.max + 1),
    ]) {
      const join = await joinSetupFor(setup, { canvas: { clientHeight: 900 }, devicePixelRatio: () => 2, sprayPng });
      expect(join.files).toEqual([]);
      expect(join.commands).not.toContain("cl_logoext png");
      expect(join.display?.antialias).toBe(true);
      expect(join.display?.pixelRatio?.()).toBe(2);
    }
  });
});

it("puts Half-Life's spray in its own folder, and looks up no country for its flagless scoreboard", async () => {
  const detectCountry = vi.fn(async () => "LT");
  const spray = new Uint8Array(SPRAY_BYTES.min);
  const setup = await joinSetupFor(defaultSetup("Gordon"), {
    mod: "valve",
    canvas: { clientHeight: 720 },
    devicePixelRatio: () => 1,
    sprayPng: async () => spray,
    detectCountry,
  });
  expect(setup.files).toEqual([{ path: "valve/logos/remapped.png", data: spray }]);
  expect(detectCountry).not.toHaveBeenCalled();
  expect(setup.commands?.join("\n")).not.toContain("setinfo");
});
