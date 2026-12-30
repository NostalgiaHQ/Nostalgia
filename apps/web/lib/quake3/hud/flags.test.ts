import { describe, expect, it } from "vitest";
import { bothHome, flagAdvice, flagLines, flagNews, flagsIn, heldFlag, RETURN_MS } from "./flags";
import { FLAG_MOMENTS, type FlagMoment, flagMatch, previewFlags } from "./flagPreview";
import { ownHud, wantsScores, withCommand, withConfig, withDeath, withSnap } from "./match";
import { numbers } from "./preview";
import { CONFIG, readRules, readScores } from "./servertext";
import { readSnap } from "./snap";
import { goalOf, leadOf } from "./team";
import { TEAM_TIME, teamMatch } from "./teamPreview";

const NOW = 1_000_000;
const at = (moment: FlagMoment) => previewFlags(moment, NOW);
const said = (moment: FlagMoment) =>
  flagLines(at(moment)).map(({ who, what, place, seconds }) =>
    [who, what, place, seconds].filter((one) => one !== null),
  );

describe("where the flags are", () => {
  it("is read from the server's two characters, red's first", () => {
    const { red, blue } = flagsIn("12", bothHome, 5000);
    expect(red).toEqual({ at: "taken", by: null, until: null });
    expect(blue).toEqual({ at: "dropped", by: null, until: 5000 + RETURN_MS });
    expect(flagsIn("", bothHome, 0)).toEqual(bothHome);
  });

  it("keeps the count of a dropped flag while the other one moves", () => {
    const dropped = flagsIn("02", bothHome, 5000);
    expect(flagsIn("12", dropped, 9000).blue.until).toBe(5000 + RETURN_MS);
  });

  it("forgets who had a flag once it is dropped or home", () => {
    const taken = at("taken");
    expect(taken.flags.blue.by).toBe(4);
    for (const now of ["00", "02"]) expect(withConfig(taken, CONFIG.flags, now).flags.blue.by).toBeNull();
  });
});

describe("the server's lines about a flag", () => {
  const { players } = flagMatch(NOW);
  it("name its taker, who is on the other side", () => {
    expect(flagNews("Visor got the BLUE flag!", players)).toEqual({ what: "got", flag: "blue", by: 4, name: "Visor" });
    // Blue can't take its own.
    expect(flagNews("Krusade got the BLUE flag!", players)?.by).toBeNull();
    expect(flagNews("Visor returned the RED flag!", players)).toBeNull();
  });

  it("tell of a team's capture, but not of the player's own, which has a card", () => {
    expect(at("told").notice?.text).toBe("Krusade scored for Blue");
    const foe = withCommand(flagMatch(NOW), 'print "Visor^7 captured the BLUE flag!\n"', NOW);
    expect(foe.notice?.text).toBe("Visor scored for Red");
    expect(withCommand(flagMatch(NOW), 'print "You^7 captured the RED flag!\n"', NOW).notice).toBeNull();
    expect(at("score").card).toMatchObject({ medal: "capture", victim: null });
  });

  it("mean nothing in the other modes", () => {
    const team = teamMatch(NOW);
    expect(withCommand(team, 'print "Visor^7 got the BLUE flag!\n"', NOW)).toBe(team);
  });
});

describe("the lines under the score", () => {
  it("say nothing while both flags are home", () => {
    expect(said("play")).toEqual([]);
  });

  it("say who has a flag, and where when it is a teammate", () => {
    expect(said("mate")).toEqual([["Krusade", "has the red flag", "Red Armor"]]);
    expect(said("taken")).toEqual([["Visor", "has your flag"]]);
  });

  it("put the player's own flag first, whoever has the other", () => {
    expect(said("both")).toEqual([
      ["Visor", "has your flag"],
      ["You", "have the red flag"],
    ]);
  });

  it("count down to a dropped flag's return, and never under a second", () => {
    expect(said("down")).toEqual([["Your flag dropped", 23]]);
    expect(said("dead")).toEqual([["Red flag dropped", 30]]);
    const late = withSnap(at("down"), readSnap(numbers({ time: TEAM_TIME + 90_000, team: 2 }))!, NOW);
    expect(flagLines(late)[0]?.seconds).toBe(1);
  });

  it("give no count for one dropped before the player came", () => {
    const joined = { ...flagMatch(NOW), snap: null };
    expect(flagLines(withConfig(joined, CONFIG.flags, "20"))[0]).toMatchObject({
      what: "Red flag dropped",
      seconds: null,
    });
  });

  it("name the followed player's flag as theirs, and no side as the player's when they follow nobody", () => {
    expect(said("watch")).toEqual([["Krusade", "has the red flag", "Red Armor"]]);
    const free = { ...at("watch"), follows: null };
    expect(flagLines(withConfig(free, CONFIG.flags, "02"))[0]?.what).toBe("Blue flag dropped");
  });
});

describe("a flag taken before the player came", () => {
  const joined = withConfig(flagMatch(NOW), CONFIG.flags, "01");
  it("is with the other side until the list of scores says who", () => {
    expect(flagLines(joined)[0]).toMatchObject({ who: "Red", what: "has your flag" });
    expect(wantsScores(joined)).toBe(true);
    // Client 4 has power-up 8, the blue flag.
    const told = withCommand(joined, `scores 1 1 2 4 30 27 9 0 ${1 << 8} 30 0 0 0 1 0 0 1`, NOW);
    expect(flagLines(told)[0]?.who).toBe("Visor");
    expect(wantsScores(told)).toBe(false);
  });

  it("is the only reason to ask for the scores", () => {
    expect(wantsScores(flagMatch(NOW))).toBe(false);
    expect(wantsScores(at("both"))).toBe(false);
  });
});

describe("the player who has the flag", () => {
  it("is told what to do with it", () => {
    expect(flagAdvice(at("have"))).toBe("Take it to your flag to score");
    expect(flagAdvice(at("both"))).toMatch(/can’t score until your flag is back/);
    expect(flagAdvice(at("play"))).toBeNull();
  });

  it("shows it over the weapon, also for one who follows them", () => {
    expect([heldFlag(at("have")), heldFlag(at("watch")), heldFlag(at("mate"))]).toEqual(["red", "red", null]);
    expect(flagAdvice(at("watch"))).toBeNull();
  });

  it("is told they lost it when they die", () => {
    expect(at("dead").death?.lost).toBe("red");
    expect(withDeath(flagMatch(NOW), 10, 0, 3, NOW).death?.lost).toBeNull();
  });
});

describe("the match", () => {
  it("has our HUD, and ends at the captures instead of the frags", () => {
    const state = flagMatch(NOW);
    expect(ownHud(state)).toBe(true);
    expect(goalOf({ rules: readRules("\\g_gametype\\4\\fraglimit\\20\\capturelimit\\8") })).toBe(8);
    expect(goalOf({ rules: readRules("\\g_gametype\\3\\fraglimit\\20\\capturelimit\\8") })).toBe(20);
    expect(leadOf(state)).toBe("Blue leads 2 to 1");
  });

  it("lists what each player did for the team", () => {
    const [row] = readScores("1 0 0 2 33 51 9 0 128 30 1 2 3 4 5 0 6".split(" "));
    expect(row).toMatchObject({
      flag: "red",
      medals: { impressive: 1, excellent: 2, humiliation: 3, defence: 4, assist: 5, capture: 6 },
    });
  });

  it("gives a medal for guarding the flag with the frag it was for", () => {
    const fragged = withDeath(flagMatch(NOW), 6, 4, 0, NOW);
    const next = withSnap(fragged, readSnap(numbers({ time: TEAM_TIME + 25, team: 2, defence: 1 }))!, NOW);
    expect(next.card).toMatchObject({ victim: "Visor", medal: "defence" });
  });

  it.each(Object.keys(FLAG_MOMENTS) as FlagMoment[])("has a preview of %s", (moment) => {
    const state = at(moment);
    expect(ownHud(state)).toBe(true);
    expect(state.phase).toBe({ dead: "dead", watch: "watching", over: "over" }[moment as string] ?? "playing");
  });
});
