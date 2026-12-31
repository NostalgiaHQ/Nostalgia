import { describe, expect, it } from "vitest";
import { DOWN_MS } from "../../quake3/hud/team";
import { previewMoment } from "./preview";
import { benchesOf, goalOf, lastAlive } from "./sides";

const NOW = 1_000_000;

describe("the two rows of gauges", () => {
  it("have the player's own team on the left, the player too, with everyone's health", () => {
    const { own, left, right } = benchesOf(previewMoment("tplay", NOW), NOW);
    expect(own).toBe("blue");
    expect(left.seats.map(({ name, health, weapon }) => [name, health, weapon])).toEqual([
      ["You", 96, "rocket"],
      ["Sarge", 130, "shotgun"],
      ["Kyonshi", 22, "machinegun"],
      ["Liz", 75, "railgun"],
    ]);
    expect(right.seats.every(({ health, weapon }) => health === null && weapon === null)).toBe(true);
  });

  it("show who was just fragged in grey for a moment, and in Elimination until the round ends", () => {
    const out = (moment: "tplay" | "round", now: number) =>
      benchesOf(previewMoment(moment, NOW), now).right.seats.flatMap(({ name, out }) => (out ? [name] : []));
    expect(out("tplay", NOW)).toEqual(["Skelebot", "Gargoyle"]);
    expect(out("tplay", NOW + DOWN_MS)).toEqual([]);
    expect(out("round", NOW + 60_000)).toEqual(["Skelebot", "Penguin"]);
  });

  it("have room for eight a side", () => {
    const { left, right } = benchesOf(previewMoment("tplay", NOW, 8), NOW);
    expect([left.seats.length, right.seats.length]).toEqual([8, 8]);
  });
});

describe("the last one alive", () => {
  it("is told once their whole team is out, with how many they face", () => {
    expect(lastAlive(previewMoment("last", NOW))).toBe(2);
    expect(lastAlive(previewMoment("round", NOW))).toBeNull();
  });

  it("isn't told when the round is won, or to one who is out", () => {
    expect(lastAlive(previewMoment("won", NOW))).toBeNull();
    expect(lastAlive(previewMoment("watch", NOW))).toBeNull();
    expect(lastAlive(previewMoment("tplay", NOW))).toBeNull();
  });
});

describe("what ends a match", () => {
  it("is rounds in Elimination, captures with flags, and frags elsewhere", () => {
    const goals = (["round", "flag", "tplay", "play"] as const).map((moment) => goalOf(previewMoment(moment, NOW)));
    expect(goals).toEqual([8, 8, 40, 20]);
  });
});
