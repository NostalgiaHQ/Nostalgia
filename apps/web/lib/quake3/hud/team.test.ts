import { describe, expect, it } from "vitest";
import { ownHud, wantsScores, withCommand, withConfig, withDeath } from "./match";
import { CONFIG, GAME, modeOf, readChat, readMates, readPlayer, type Rules } from "./servertext";
import { conditionOf, deathsIn, leadOf, neededSide, teamsOf, troubles, winnerOf } from "./team";
import { previewTeam, TEAM_MOMENTS, teamMatch, type TeamMoment } from "./teamPreview";

const NOW = 1_000_000;
const names = (members: readonly { name: string }[]) => members.map(({ name }) => name);

describe("the players' sides", () => {
  it("come with their team's colours, and a head only the mission pack has is Sarge's", () => {
    expect(readPlayer("\\n\\Ann\\t\\1\\hmodel\\visor/gorre")).toMatchObject({ side: "red", head: "visor/red" });
    expect(readPlayer("\\n\\Ann\\t\\2\\hmodel\\*james")).toMatchObject({ side: "blue", head: "sarge/blue" });
    expect(readPlayer("\\n\\Ann\\t\\3\\hmodel\\visor")).toMatchObject({ side: null, spectator: true, head: "visor" });
    expect(readPlayer("\\n\\Ann\\t\\0\\hmodel\\visor/gorre")).toMatchObject({ side: null, head: "visor/gorre" });
  });

  it("put the player's own team on the left, without the player", () => {
    const { own, left, right } = teamsOf(teamMatch(NOW));
    expect([own, left.side, right.side]).toEqual(["blue", "blue", "red"]);
    expect([left.score, right.score]).toEqual([31, 24]);
    expect(names(left.members)).toEqual(["Daemia", "Krusade"]);
    expect(names(right.members)).toEqual(["Sarge", "Visor", "Anarki"]);
  });

  it("are those of the player they follow while they watch, and all of both when they follow nobody", () => {
    const following = teamsOf(previewTeam("watch", NOW));
    expect(following.own).toBe("blue");
    expect(names(following.left.members)).toEqual(["Daemia"]);
    const free = teamsOf({ ...previewTeam("watch", NOW), follows: null });
    expect([free.own, free.left.side]).toEqual([null, "red"]);
    expect(names(free.right.members)).toEqual(["Daemia", "Krusade"]);
    expect(troubles(free)).toEqual([]);
  });

  it("send a player where the server would: the smaller team, else the one behind", () => {
    // Without the player blue has two, and red three.
    expect(neededSide(teamMatch(NOW))).toBe("blue");
    const even = withConfig(teamMatch(NOW), CONFIG.players + 5, "");
    expect(neededSide(even)).toBe("red");
    expect(neededSide(withConfig(even, CONFIG.first, "31"))).toBe("blue");
  });
});

describe("how the team is doing", () => {
  it("is read from the server's line, up to where it was cut", () => {
    const mates = readMates("2 1 3 24 5 7 18 4 1 100".split(" "));
    expect([...mates]).toEqual([
      [1, { place: 3, health: 24, armour: 5, weapon: "railgun", powerups: ["quad", "invisible"] }],
    ]);
  });

  it("is told of teammates, never of the others", () => {
    const { left, right } = teamsOf(previewTeam("help", NOW));
    expect(left.members.map(({ shape }) => shape?.health)).toEqual([24, 125]);
    expect(left.members[1]!.shape).toMatchObject({ powerup: "quad", place: "Quad", armour: 100 });
    expect(right.members.every(({ shape }) => shape === null)).toBe(true);
  });

  it("names the place of one in trouble, the worst first, and nobody who is down", () => {
    expect(troubles(teamsOf(previewTeam("help", NOW)))).toEqual(["Daemia, Upper Hallway"]);
    const both = withCommand(teamMatch(NOW), "tinfo 2 1 0 30 0 7 0 2 1 9 0 3 0", NOW);
    expect(troubles(teamsOf(both))).toEqual(["Krusade, Red Armor", "Daemia"]);
    const down = withCommand(teamMatch(NOW), "tinfo 1 1 3 0 0 7 0", NOW);
    expect(troubles(teamsOf(down))).toEqual([]);
  });

  it("has a word for each amount of health", () => {
    const of = (health: number) => conditionOf({ health, armour: 0, weapon: null, powerup: null, place: "" });
    expect([125, 70, 69, 35, 34, 1, 0].map(of)).toEqual(["fine", "fine", "hurt", "hurt", "trouble", "trouble", "dead"]);
  });

  it("stays the same object while the server says the same", () => {
    const line = "tinfo 1 1 3 24 0 7 0";
    const state = withCommand(teamMatch(NOW), line, NOW);
    expect(withCommand(state, line, NOW)).toBe(state);
  });

  it("goes with the match", () => {
    expect(withCommand(teamMatch(NOW), "map_restart", NOW).mates.size).toBe(0);
  });
});

describe("the score", () => {
  it("says who leads and who won", () => {
    expect(leadOf({ first: 24, second: 32, rules: null })).toBe("Blue leads by 8");
    expect(leadOf({ first: 5, second: 4, rules: null })).toBe("Red leads by 1");
    expect(leadOf({ first: 12, second: 12, rules: null })).toBe("Level at 12");
    expect([winnerOf({ first: 43, second: 50 }), winnerOf({ first: 7, second: 7 })]).toEqual(["blue", null]);
  });

  it("takes a frag from one who frags a teammate", () => {
    const score = (by: number, victim: number) =>
      withDeath(teamMatch(NOW), 6, victim, by, NOW).rows.find(({ client }) => client === by)!.score;
    expect(score(0, 3)).toBe(15);
    expect(score(0, 1)).toBe(13);
  });

  it("doesn't need the list of players, so nothing asks for it", () => {
    expect(wantsScores(teamMatch(NOW))).toBe(false);
  });
});

it("a line to the team has who said it and where they are", () => {
  expect(readChat("\u0019(Daemia^7\u0019) (Upper Hallway)\u0019: ^5help")).toEqual({
    name: "Daemia",
    text: "help",
    team: true,
    place: "Upper Hallway",
  });
  expect(readChat("\u0019((x) y^7\u0019)\u0019: ^5hi")).toEqual({ name: "(x) y", text: "hi", team: true });
  expect(readChat("\u0019[Ann^7\u0019]\u0019: ^6psst")).toEqual({ name: "Ann", text: "psst" });
  // To everyone, from a player whose name looks like a line to the team.
  expect(readChat("(Ann) (Quad)^7\u0019: ^2hi")).toEqual({ name: "(Ann) (Quad)", text: "hi" });
});

it("changing sides too soon says so", () => {
  const line = 'print "May not switch teams more than once per 5 seconds.\n"';
  expect(withCommand(teamMatch(NOW), line, NOW).notice?.text).toBe("You can change sides every 5 seconds");
});

it("the latest death of each player counts", () => {
  const state = withDeath(withDeath(teamMatch(NOW), 6, 4, 0, NOW), 6, 4, 0, NOW + 900);
  expect([...deathsIn(state.kills)]).toEqual([[4, NOW + 900]]);
});

it("every moment of the preview has our HUD", () => {
  for (const moment of Object.keys(TEAM_MOMENTS) as TeamMoment[]) {
    expect(ownHud(previewTeam(moment, NOW)), moment).toBe(true);
  }
  expect(previewTeam("frag", NOW).card).toMatchObject({ victim: "Visor", medal: "excellent" });
  expect(previewTeam("dead", NOW)).toMatchObject({ phase: "dead", death: { killer: 4 } });
  expect(teamsOf(previewTeam("full", NOW)).left.members).toHaveLength(7);
  expect(previewTeam("say", NOW).chat).toHaveLength(2);
});

it("a match's game type is the mode every page knows, and Free for All before it is known", () => {
  const mode = (type: number) => modeOf({ type } as Rules);
  expect([GAME.freeForAll, GAME.duel, GAME.team, GAME.flags].map(mode)).toEqual(["q3ffa", "q3duel", "q3tdm", "q3ctf"]);
  expect(modeOf(null)).toBe("q3ffa");
});
