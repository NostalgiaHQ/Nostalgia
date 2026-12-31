// The voice menu, the fireteam's, and the orders they and the rest of the HUD send.
import { describe, expect, it } from "vitest";
import { CLASS_NAMES } from "./classes";
import { CS } from "./config";
import type { Match } from "./match";
import {
  applyOrder,
  followOrder,
  joinOrder,
  mateOrder,
  readyOrder,
  sayOrder,
  teamCallOrder,
  voteOrder,
} from "./orders";
import { readAddress } from "./preview/address";
import { sceneOf } from "./preview/moments";
import { matchOf } from "./preview/scene";
import { peopleFor, teamView } from "./team";
import type { ListView } from "./view";
import { callSign, callWords, digit, VOICE_LISTS, voiceView } from "./voice";

const orders = (view: ListView) => view.rows.flatMap(({ act }) => (act.is === "send" ? act.orders : []));
const opened = (view: ListView) => view.rows.flatMap(({ act }) => (act.is === "open" ? [act.list] : []));
const scene = (is: string): Match => sceneOf(readAddress({ view: "team", is })).match;

describe("the voice menu", () => {
  it("has lists that lead to lists there are, with a digit and a letter of its own for each row", () => {
    const state = matchOf({});
    for (const id of VOICE_LISTS) {
      const view = voiceView(state, id);
      expect(view.rows.length).toBeGreaterThan(0);
      expect(view.rows.length).toBeLessThanOrEqual(10);
      expect(view.rows.map(({ key }) => key)).toEqual(view.rows.map((_, i) => digit(i)));
      const letters = view.rows.map(({ letter }) => letter);
      expect(new Set(letters).size, id).toBe(letters.length);
      for (const list of [...opened(view), ...(view.back === null ? [] : [view.back])])
        expect(VOICE_LISTS).toContain(list);
    }
  });

  it("calls to the side or to both, and in the fireteam's menu to the fireteam", () => {
    const state = matchOf({});
    expect(orders(voiceView(state, "requests"))[0]).toBe("vsay_team Medic");
    expect(orders(voiceView(state, "all"))[0]).toMatch(/^vsay \w+$/);
    const team = voiceView(state, "requests", true);
    expect(orders(team)[0]).toBe("vsay_buddy -1 0 Medic");
    expect(team).toMatchObject({ opens: "fireteam", to: "your fireteam", back: "say-groups" });
  });

  it("says what one is, by one's class", () => {
    const calls = CLASS_NAMES.map((cls) => orders(voiceView(matchOf({ cls }), "own"))[0]);
    expect(new Set(calls).size).toBe(CLASS_NAMES.length);
  });

  it("has words and a sign for a call, in any letters", () => {
    expect([callWords("MEDIC"), callSign("medic")]).toEqual(["Medic", "medic"]);
    expect([callWords("Nothing"), callSign("Nothing")]).toEqual(["", "voice"]);
  });
});

describe("the fireteam's menu", () => {
  it("calls to all of it, or to one class with who plays it", () => {
    const view = teamView(matchOf({}), "calls");
    expect(orders(view)).toEqual(["vsay_buddy -1 0 FTAttack", "vsay_buddy -1 0 FTFallBack"]);
    expect(view.rows.filter(({ act }) => act.is === "open").map(({ text, more }) => [text, more])).toEqual([
      ["Soldier", "Dunn"],
      ["Medic", "Kowalski"],
      ["Covert Ops", "Reyes"],
      ["All other calls", ""],
      ["The fireteam", "propose, leave"],
    ]);
    expect(orders(teamView(matchOf({}), "medic"))[0]).toMatch(/^vsay_buddy 1 0 FT/);
    expect(teamView(matchOf({}), "say-requests").title).toBe("Requests");
  });

  it("lets a member propose, and a leader invite, remove and warn", () => {
    expect(opened(teamView(scene("member"), "fireteam"))).toEqual(["propose"]);
    expect(opened(teamView(scene("leader"), "fireteam"))).toEqual(["invite", "kick", "warn", "admin"]);
    expect(orders(teamView(scene("invite"), "invite"))).toEqual(["fireteam invite 5", "fireteam invite 8"]);
    expect(peopleFor(scene("leader"), "kick").map(({ name }) => name)).toEqual(["Kowalski", "Reyes", "Dunn"]);
  });

  it("turns the page of many players", () => {
    const first = teamView(scene("many"), "invite");
    expect(first.rows).toHaveLength(9);
    expect(opened(first)).toEqual(["invite:1"]);
    const second = teamView(scene("many"), "invite:1");
    expect(second.rows.length).toBeGreaterThan(1);
    expect(opened(second)).toEqual(["invite:2"]);
    expect(orders(teamView(scene("many"), "invite:2"))).toEqual(orders(first));
  });

  it("makes one or asks to join one of the own side, unless it is full", () => {
    const view = teamView(scene("none"), "calls");
    expect(orders(view)).toEqual(["fireteam create", "fireteam apply 1", "fireteam apply 2"]);
    expect(view.rows[2]!.sign).toBe("lock");
    const strings = { [CS.fireteams]: "\\id\\0\\l\\1\\p\\0\\c\\000000000000007e" };
    const full = teamView(matchOf({ friends: 0, strings }), "calls").rows[1]!;
    expect(full).toMatchObject({ more: "6 of 6", locked: true, act: { is: "none" } });
  });
});

describe("orders for the server", () => {
  it("are those it takes, with players counted as it does", () => {
    expect(joinOrder({ side: "axis", cls: "medic", first: 3, second: 2, start: 0 })).toBe("team r 1 3 2");
    expect(teamCallOrder("FTAttack", "medic", [3, 4])).toBe("vsay_buddy 1 2 3 4 FTAttack");
    expect([mateOrder("kick", 0), applyOrder(3)]).toEqual(["fireteam kick 1", "fireteam apply 4"]);
    expect([voteOrder(true), voteOrder(false), readyOrder(true), readyOrder(false)]).toEqual([
      "vote yes",
      "vote no",
      "ready",
      "notready",
    ]);
    expect([followOrder("next"), followOrder(4), followOrder("axis")]).toEqual([
      "follownext",
      "follow 4",
      "follow axis",
    ]);
  });

  it("send what is typed as the game takes it, and cut what is too long at a whole letter", () => {
    expect(sayOrder(" hello ", "side")).toBe('say_team "hello"');
    expect(sayOrder('say "ą"', "fireteam")).toBe('say_buddy "say \\u{34}\\u{261}\\u{34}"');
    expect(sayOrder("  ", "all")).toBeNull();
    const long = sayOrder("ą".repeat(80), "all")!;
    expect(long.length).toBeLessThanOrEqual(150 + 'say ""'.length);
    expect(long).toMatch(/\\u\{261\}"$/);
  });
});
