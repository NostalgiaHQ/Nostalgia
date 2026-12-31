// What is said and read: the chat's lines, the maps' briefings and the weapons' names.
import { describe, expect, it } from "vitest";
import { briefingOf, killsBriefing } from "./briefing";
import { readLine } from "./client";
import { saidDraft } from "./say";
import { deathBy, isThrown, pictureName, weaponName, weaponPicture } from "./weapons";

describe("a line of the chat", () => {
  const said = (player: number, text: string) =>
    saidDraft(
      { player, text },
      (index) => ({ 2: "Miller", 3: "(A) Kowalski" })[index],
      () => "T",
    );

  it("has its speaker, their side and the game's marks", () => {
    expect(said(2, "\u0002(DEAD)(TEAM) Miller: on the hill")).toEqual({
      sender: 2,
      name: "Miller",
      team: "T",
      tags: ["dead", "team"],
      spans: [{ text: "on the hill", tone: "plain" }],
    });
    expect(said(3, "(Voice) (A) Kowalski: Sniper!")).toMatchObject({ name: "(A) Kowalski", tags: ["radio"] });
    expect(said(2, "Miller: Miller: hello")?.spans[0]?.text).toBe("Miller: hello");
  });

  it("is the server's when no player says it, or the name only comes up in it", () => {
    expect(said(0, "Miller: hello")).toMatchObject({ sender: 0, name: "", team: null });
    expect(said(2, "The flag was taken by Miller: well done")).toMatchObject({ sender: 0 });
  });

  it("is nothing when it is empty", () => {
    expect(said(0, " \n")).toBeNull();
    expect(said(2, "Miller: ")).toBeNull();
  });

  it("comes from the client with the player before it", () => {
    expect(readLine("12 Miller: two\nlines")).toEqual({ player: 12, text: "Miller: two\nlines" });
    expect(readLine("Miller")).toBeNull();
  });
});

describe("a briefing", () => {
  it("joins the lines its maker wrapped, and keeps lists", () => {
    const text =
      "Anzio\r\n\r\nThe allies must\r\n  take the   town.\r\n\r\n=====\r\n\r\nGoals:\r\n- the plaza\r\n- the bridge\r\n";
    expect(briefingOf(text)).toBe("Anzio\n\nThe allies must take the town.\n\nGoals:\n- the plaza\n- the bridge");
  });

  it("is none when nothing is written", () => {
    expect(briefingOf("\r\n \n----\n")).toBeUndefined();
    expect(briefingOf("word ".repeat(2000))!.length).toBeLessThanOrEqual(4000);
  });

  it("tells of kills in Team Deathmatch, not of the map's flags", () => {
    expect(killsBriefing(100)).toContain("The first side to 100 kills wins");
    expect(killsBriefing(0)).toContain("most kills when the time is up");
  });
});

describe("a weapon", () => {
  it("has a name and a picture, and is thrown or not", () => {
    expect([weaponName(5), weaponPicture(5), isThrown(5)]).toEqual(["M1 Garand", "garand", false]);
    expect([13, 36].every(isThrown)).toBe(true);
    expect([weaponName(99), weaponPicture(99)]).toEqual(["", null]);
  });

  it("is told by the death messages' own numbers past the PIAT", () => {
    expect(deathBy(17)).toMatchObject({ name: "MG42" });
    expect(deathBy(36)).toMatchObject({ name: "Folding carbine" });
    expect(deathBy(39)).toMatchObject({ name: "Mills bomb" });
    expect(deathBy(0)).toEqual(expect.objectContaining({ picture: "world" }));
    expect(pictureName("garandbutt")).toBe("Rifle butt");
  });
});
