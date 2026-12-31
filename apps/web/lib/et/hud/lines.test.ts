import { describe, expect, it } from "vitest";
import { readLine } from "./lines";

describe("the server's commands", () => {
  it("reads what is said, by whom and to whom", () => {
    expect(readLine('chat "^7Fox^7: ^2go: now" 4 0')).toEqual({
      is: "chat",
      to: "all",
      from: 4,
      name: "Fox",
      text: "go: now",
      at: null,
    });
    // Players choose their names: what comes before the server's own sign is all of it.
    expect(readLine('chat "^7Kowalski: go^7: ^2hello" 4 0')).toMatchObject({ name: "Kowalski: go", text: "hello" });
    expect(readLine('chat "Fox: hello" 4 0')).toMatchObject({ name: "Fox", text: "hello" });
    expect(readLine('tchat "^5cover me" 4 10 20 30')).toMatchObject({ to: "side", text: "cover me", at: [10, 20, 30] });
    expect(readLine('tchat "^3here" 4 10 20 30')).toMatchObject({ to: "fireteam", text: "here" });
    expect(readLine('chat "The server talks" -1')).toMatchObject({ from: -1, name: "", text: "The server talks" });
  });

  it("reads voice calls: those to a side say where the caller is", () => {
    expect(readLine("vtchat 0 4 Medic 10 20 30 0.52 1")).toEqual({
      is: "call",
      from: 4,
      to: "side",
      id: "Medic",
      random: 0.52,
      recording: 1,
      own: "",
      silent: false,
      at: [10, 20, 30],
    });
    expect(readLine('vchat 1 4 Hi 0.1 -1 "hello all"')).toMatchObject({
      to: "all",
      at: null,
      random: 0.1,
      recording: -1,
      own: "hello all",
      silent: true,
    });
    expect(readLine("vbchat 0 4 FTAttack 1 2 3 0 0")).toMatchObject({ to: "fireteam" });
  });

  it("reads the lines for the middle and the edges", () => {
    expect(readLine('cp "^1Stop" 2')).toEqual({ is: "centre", text: "Stop" });
    expect(readLine('cpm "Fox joined"')).toEqual({ is: "news", text: "Fox joined", kind: 4 });
    expect(readLine('cpm "Fox joined" 14')).toMatchObject({ kind: 14 });
    expect(readLine('bp "Maintenance"')).toEqual({ is: "banner", text: "Maintenance" });
    expect(readLine('xpgain 1 2.5 "a wall"')).toEqual({
      is: "gain",
      skill: "engineering",
      points: 2.5,
      reason: "a wall",
    });
    expect(readLine("xpgain 9 1")).toBeNull();
  });

  it("reads the scores in both parts", () => {
    const first = readLine("sc0 10 20 2 4 33 25 8 32 3 -1 5 7 -1 2 0 0 -2");
    expect(first).toEqual({
      is: "scores",
      first: true,
      axis: 10,
      allies: 20,
      list: [
        {
          client: 4,
          xp: 33,
          ping: 25,
          minutes: 8,
          carries: true,
          ready: true,
          bot: true,
          lives: null,
        },
        {
          client: 5,
          xp: 7,
          ping: null,
          minutes: 2,
          carries: false,
          ready: false,
          bot: false,
          lives: -1,
        },
      ],
    });
    expect(readLine("sc1 1 6 1 30 0 0 0 3")).toMatchObject({ first: false, list: [{ client: 6, lives: 3 }] });
  });

  it("reads somebody's own numbers: weapons, damage and the XP of each skill", () => {
    // Weapons 3 and 5 of the server's list, ten numbers, two skills.
    const found = readLine(
      `ws 4 2 ${(1 << 3) | (1 << 5)} 1 4 0 1 0 10 40 2 1 3 500 300 5 6 1 2 3 0 9 9 ${(1 << 1) | (1 << 4)} 12 30`,
    );
    expect(found).toEqual({
      is: "statistics",
      statistics: {
        client: 4,
        weapons: [
          {
            counted: 3,
            hits: 1,
            shots: 4,
            kills: 0,
            deaths: 1,
            heads: 0,
          },
          {
            counted: 5,
            hits: 10,
            shots: 40,
            kills: 2,
            deaths: 1,
            heads: 3,
          },
        ],
        damage: 500,
        taken: 300,
        gibs: 1,
        assists: 2,
        ownKills: 3,
        teamKills: 0,
        skills: {
          engineering: 12,
          lightweapons: 30,
        },
      },
    });
  });

  it("reads the lists of the end", () => {
    expect(readLine("impkd0 3 1 2 0 0 0 50 1 0 4 1 1 0 20")).toMatchObject({
      first: true,
      list: [
        { kills: 3, assists: 1, deaths: 2 },
        { kills: 1, assists: 0, deaths: 4, gibs: 1, ownKills: 1 },
      ],
    });
    expect(readLine("impkd1 0 0 0 0 0 0 0")).toMatchObject({ first: false });
    expect(readLine("impt 60000 130000 200000 41700 0 90000")).toMatchObject({
      list: [
        { axis: 1, allies: 2, played: 3 },
        { axis: 0, played: 1 },
      ],
    });
    expect(readLine("imwa 25.5 4 0 0")).toMatchObject({ list: [{ accuracy: 25.5, heads: 4 }, { accuracy: 0 }] });
    expect(readLine("imws 1 2 3 4 0 0 0 10 5 1")).toMatchObject({
      hits: { head: 1, arms: 2, body: 3, legs: 4, weapons: [{ counted: 1, shots: 10, hits: 5, kills: 1 }] },
    });
  });

  it("reads the fireteam's questions, and what came of them", () => {
    expect(readLine("invitation 7")).toEqual({ is: "question", about: "invite", client: 7, by: -1 });
    expect(readLine("proposition 7 3")).toEqual({ is: "question", about: "propose", client: 7, by: 3 });
    expect(readLine("aft -1")).toEqual({ is: "question", about: "private", client: -1, by: -1 });
    expect(readLine("aftj -2")).toEqual({ is: "answer", about: "join", answer: "answered" });
    expect(["-1", "-2", "-3"].map((n) => readLine(`application ${n}`))).toMatchObject([
      { answer: "sent" },
      { answer: "refused" },
      { answer: "approved" },
    ]);
    expect(readLine("invitation -9")).toBeNull();
  });

  it("reads one's starting place and a restart, and passes over the rest", () => {
    expect(readLine("getspawnpt 2 -1 1")).toEqual({ is: "start", chosen: 2, place: -1, real: 1 });
    expect(readLine("map_restart")).toEqual({ is: "restart" });
    expect([readLine("rockandroll"), readLine("")]).toEqual([null, null]);
  });
});
