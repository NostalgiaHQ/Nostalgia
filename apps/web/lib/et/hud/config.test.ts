import { describe, expect, it } from "vitest";
import {
  CS,
  readFireteam,
  readLimit,
  readPlayer,
  readSpot,
  readStart,
  readStates,
  readThresholds,
  vote,
  winner,
} from "./config";

describe("the texts an ET: Legacy server keeps", () => {
  it("reads a player of the own side", () => {
    const text =
      "\\n\\^1Fox\\t\\2\\c\\2\\lc\\1\\r\\3\\m\\1000200\\s\\2100001\\dn\\-1\\w\\8\\lw\\24\\sw\\7\\lsw\\35\\mu\\0\\ref\\1";
    expect(readPlayer(5, text)).toEqual({
      client: 5,
      name: "Fox",
      team: 2,
      cls: "engineer",
      nextCls: "medic",
      rank: 3,
      medals: expect.objectContaining({ battlesense: 1, lightweapons: 2, firstaid: 0 }),
      skills: expect.objectContaining({ battlesense: 2, engineering: 1, disguise: 1 }),
      weapon: 8,
      nextWeapon: 24,
      second: 7,
      nextSecond: 35,
      disguisedAs: null,
      bot: false,
      referee: true,
      muted: false,
    });
  });

  it("tells of an enemy no more than the server does", () => {
    expect(readPlayer(9, "\\n\\Weber\\t\\1")).toMatchObject({
      team: 1,
      cls: null,
      rank: null,
      skills: null,
      medals: null,
    });
    expect(readPlayer(9, "")).toBeNull();
    expect(readPlayer(9, "\\t\\3")!.name).toBe("?");
  });

  it("reads where a side starts, and that one is closed", () => {
    expect(readStart(3, "\\s\\The camp\\x\\-120\\y\\40\\t\\2\\c\\5")).toEqual({
      id: 3,
      name: "The camp",
      x: -120,
      y: 40,
      z: null,
      side: "allies",
      closed: false,
      players: 5,
    });
    expect(readStart(3, "\\s\\The camp\\x\\0\\y\\0\\z\\16\\t\\258")).toMatchObject({
      side: "allies",
      closed: true,
      z: 16,
    });
    expect(readStart(3, "\\x\\1")).toBeNull();
  });

  it("reads a place with its objectives", () => {
    expect(readSpot(2, "\\s\\17\\e\\80\\x\\1\\y\\2\\z\\3\\o\\5\\n\\Gate", "the ^3Gate")).toEqual({
      index: 2,
      said: "the Gate",
      name: "Gate",
      entity: 80,
      x: 1,
      y: 2,
      z: 3,
      objectives: [1, 3],
      main: true,
      destroy: true,
      build: false,
      vehicle: false,
      cabinet: false,
      post: false,
    });
    expect(readSpot(2, "\\s\\64", "the Post")).toMatchObject({ name: "the Post", post: true, objectives: [] });
  });

  it("names a fireteam by its leader's side and reads who is in it", () => {
    const text = "\\id\\1\\l\\4\\p\\1\\c\\8000000100000012";
    expect(readFireteam(7, text, () => "allies")).toEqual({
      slot: 7,
      name: "Baker",
      leader: 4,
      closed: true,
      clients: [1, 4, 32, 63],
    });
    expect(readFireteam(7, text, () => "axis")!.name).toBe("Bruno");
    expect(readFireteam(7, "\\id\\-1", () => null)).toBeNull();
  });

  it("reads what is done with each objective for both sides", () => {
    const text = "\\a1\\1\\x1\\2\\a2\\0\\x2\\0\\a3\\2\\x3\\1";
    expect(readStates(text, "allies")).toEqual(["done", null, "failed"]);
    expect(readStates(text, "axis")).toEqual(["failed", null, "done"]);
    expect(readStates("", "axis")).toEqual([]);
  });

  it("reads how many of a side may be something", () => {
    const of = (text: string | undefined, players: number) => readLimit(text)?.of(players) ?? null;
    expect([of("-1", 5), of(undefined, 5), of("3", 5), of("50%", 5), of("50.", 5), of("50%-", 5)]).toEqual([
      null,
      null,
      3,
      3,
      3,
      2,
    ]);
  });

  it("takes the server's own steps for the levels", () => {
    const levels = readThresholds("\\bs\\10,20,30,40\\en\\1,2\\cv\\-1,50,90,140");
    expect(levels.battlesense).toEqual([10, 20, 30, 40]);
    expect(levels.engineering).toEqual([20, 50, 90, 140]);
    expect(levels.disguise[0]).toBe(-1);
  });

  it("reads a vote while there is one, and who won", () => {
    const strings = new Map<number, string>([
      [CS.voteTime, "9000"],
      [CS.voteText, "^3map one"],
      [CS.voteYes, "2"],
    ]);
    expect(vote(strings)).toEqual({ began: 9000, text: "map one", yes: 2, no: 0 });
    expect(vote(new Map([...strings, [CS.voteTime, ""]]))).toBeNull();
    const won = (text: string) => winner(new Map([[CS.winner, text]]));
    expect([won(""), won("\\w\\-1"), won("\\w\\0"), won("\\w\\1")]).toEqual([null, "nobody", "axis", "allies"]);
  });
});
