import { describe, expect, it } from "vitest";
import { filesOf, installLine, megabytes, pingLevel, pingText, playersText } from "./format";

describe("the launcher's words", () => {
  it("say sizes in megabytes", () => {
    expect(megabytes(8_400_000)).toBe("8.4 MB");
    expect(megabytes(612_300_000)).toBe("612 MB");
  });

  it("say what an install does and how far it is", () => {
    expect(installLine({ step: "steamcmd", progress: null })).toEqual({ text: "Getting SteamCMD from Valve" });
    expect(installLine({ step: "game", progress: null })).toEqual({ text: "Signing in to Steam anonymously" });
    expect(installLine({ step: "game", progress: { stage: "downloading", done: 150e6, total: 600e6 } })).toEqual({
      text: "Getting the game files from Steam, downloading · 150 MB of 600 MB",
      done: 0.25,
    });
    expect(installLine({ step: "game", progress: { stage: "updating SteamCMD", done: 1e6, total: 4e6 } })).toEqual({
      text: "Updating SteamCMD · 1.0 MB of 4.0 MB",
      done: 0.25,
    });
    expect(installLine({ step: "maps", progress: { stage: "downloading", done: 53e6, total: 106e6 } })).toEqual({
      text: "Getting Nostalgia's map pack · 53 MB of 106 MB",
      done: 0.5,
    });
  });

  it("say a ping", () => {
    expect([pingLevel(18), pingLevel(60), pingLevel(140)]).toEqual(["good", "warn", "bad"]);
    expect([pingText(18), pingText(null), pingText(undefined)]).toEqual(["18 ms", "No answer", "…"]);
  });

  it("say who plays, bots apart", () => {
    expect(playersText({ players: 12, bots: 0, slots: 20 })).toBe("12 of 20");
    expect(playersText({ players: 5, bots: 2, slots: 20 })).toBe("3 + 2 bots of 20");
    expect(playersText({ players: 1, bots: 1, slots: 8 })).toBe("0 + 1 bot of 8");
    // A count from the list, older than the bots'.
    expect(playersText({ players: 1, bots: 4, slots: 8 })).toBe("0 + 1 bot of 8");
  });

  it("say what of Counter-Strike's files is here", () => {
    const status = { installing: null, note: null, mapPack: true } as const;
    const files = (game: { from: "steam" | "chosen"; folder: string } | null, mapPack = true) =>
      filesOf({ ...status, mapPack, games: { cs16: game, dod: null } }, "cs16");
    expect(files(null)).toMatchObject({
      ready: false,
      text: expect.stringMatching(/^Free from Steam/),
    });
    expect(files({ from: "steam", folder: "/hl" })).toEqual({
      ready: true,
      text: "Found in your Steam library",
    });
    expect(files({ from: "chosen", folder: "/hl" }, false)).toEqual({
      ready: false,
      text: "In the folder you chose. Its map pack is to come, 106 MB.",
    });
  });

  it("say what of Day of Defeat's is, which needs no map pack", () => {
    const status = { installing: null, note: null, mapPack: false } as const;
    const files = (game: { from: "steam"; folder: string } | null) =>
      filesOf({ ...status, games: { cs16: null, dod: game } }, "dod");
    expect(files(null)).toMatchObject({ ready: false, text: expect.stringContaining("about 1 GB") });
    expect(files({ from: "steam", folder: "/hl" })).toEqual({ ready: true, text: "Found in your Steam library" });
  });
});
