import { describe, expect, it } from "vitest";
import { zip } from "../../shared/packFixture";
import { askView } from "./asks";
import { CS } from "./config";
import { openMaps, readTitle } from "./maps";
import type { Match } from "./match";
import { openPacks } from "./packs";
import { matchOf } from "./preview/scene";
import type { ListView } from "./view";
import { voteState, votesView } from "./votes";

const MAPS = [
  { file: "harbour", title: "The Old Harbour" },
  { file: "pass", title: "Pass in the Snow" },
];
/** A server without votes says no to each of the 23. */
const NONE = 2 ** 23 - 1;
/** What ours allows where it has votes on (VOTES in apps/server/src/games/et/options.ts), a poll among it. */
const OURS = NONE - [3, 4, 8, 9, 10, 17, 20, 21, 22].reduce((all, bit) => all + 2 ** bit, 0);
const match = (
  voteflags: number | null,
  more: Partial<Match> = {},
  wish: Parameters<typeof matchOf>[0] = {},
): Match => {
  const state = matchOf(wish);
  const rules = { ...state.rules, mapname: "Town", ...(voteflags === null ? {} : { voteflags: String(voteflags) }) };
  return { ...state, rules, maps: MAPS, ...more };
};
const orders = (view: ListView) => view.rows.flatMap(({ act }) => (act.is === "send" ? act.orders : []));

describe("calling a vote", () => {
  it("offers what the server allows, each with a digit of its own", () => {
    const view = votesView(match(OURS), "calls");
    expect(orders(view)).toEqual([
      "callvote matchreset",
      "callvote shuffleteams",
      "callvote shuffleteams_norestart",
      "callvote swapteams",
      "callvote surrender",
      "callvote cointoss",
    ]);
    expect(view.rows.map(({ key }) => key)).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
    expect(view.rows[0]).toMatchObject({ text: "Another map", act: { is: "open", list: "map" } });
    // One of the two that start the match again is enough.
    expect(orders(votesView(match(OURS + 16), "calls"))[0]).toBe("callvote maprestart");
  });

  it("never offers to send somebody away, whatever the server allows", () => {
    const all = [...orders(votesView(match(0), "calls")), ...orders(votesView(match(0), "map"))].join(" ");
    expect(all).not.toMatch(/kick|mute|ref/);
  });

  it("offers the start of the match while it waits for everybody's word, and no surrender", () => {
    const early = votesView(match(OURS, {}, { early: true }), "calls");
    expect(orders(early)[0]).toBe("callvote startmatch");
    expect(orders(early).join(" ")).not.toMatch(/surrender|norestart/);
  });

  it("is there only with votes allowed, for somebody on a side, and once no other is on", () => {
    expect(voteState(match(OURS))).toBe("now");
    expect([match(null), match(NONE)].map(voteState)).toEqual([null, null]);
    expect(votesView(match(NONE), "calls").rows).toEqual([]);
    const state = match(OURS);
    expect(voteState({ ...state, numbers: { ...state.numbers!, team: 3 } })).toBeNull();
    expect(voteState({ ...state, numbers: null })).toBeNull();
    const strings = new Map([...state.strings, [CS.voteTime, String(state.time - 9000)], [CS.voteText, "Swap Teams"]]);
    expect(voteState({ ...state, strings } as Match)).toBe("on");
  });

  it("goes to another map than this one, by the names the game gives them", () => {
    const here = { file: "town", title: "Our Town" };
    const view = votesView(match(OURS, { maps: [here, ...MAPS] }), "map");
    expect(view.rows.map(({ text }) => text)).toEqual(["The Old Harbour", "Pass in the Snow"]);
    expect(orders(view)).toEqual(["callvote map harbour", "callvote map pass"]);
    expect(view.back).toBe("calls");
    // Nowhere else to go.
    expect(votesView(match(OURS, { maps: [here] }), "calls").rows[0]!.text).toBe("Start the match again");
  });

  it("turns the page of a long list of maps", () => {
    const maps = Array.from({ length: 10 }, (_, i) => ({ file: `map${i}`, title: `Map ${i}` }));
    const first = votesView(match(OURS, { maps }), "map");
    expect(first.rows).toHaveLength(9);
    expect(first.rows[8]).toMatchObject({ key: "9", act: { is: "open", list: "map:1" } });
    expect(orders(votesView(match(OURS, { maps }), "map:1"))).toEqual(["callvote map map8", "callvote map map9"]);
  });

  it("names the map in the question to everybody", () => {
    const state = match(OURS);
    const strings = new Map([
      ...state.strings,
      [CS.voteTime, String(state.time - 9000)] as const,
      [CS.voteText, "Change map to harbour (called by Fox)"] as const,
    ]);
    expect(askView({ ...state, strings })!.text.map(({ text }) => text)).toEqual([
      "A vote: ",
      "the map The Old Harbour",
    ]);
  });
});

describe("the maps in the player's packs", () => {
  const bytes = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

  it("have the names the game gives them, in their order", async () => {
    const packs = openPacks([
      zip({
        "maps/pass.bsp": bytes("map"),
        "maps/Harbour.bsp": bytes("map"),
        "maps/harbour_tc.tga": bytes("picture"),
        "maps/bad name.bsp": bytes("map"),
        "scripts/pass.arena": bytes('{\n map "pass"\n longname "W\u00fcst ^1Pass" // here\n}'),
      }),
      zip({ "maps/pass.bsp": bytes("newer") }),
    ]);
    expect(await openMaps(packs)).toEqual([
      { file: "harbour", title: "harbour" },
      { file: "pass", title: "Wüst Pass" },
    ]);
  });

  it("keep their file's name where the game has no other", () => {
    expect(readTitle('{ map "x" }')).toBe("");
    expect(readTitle("longname")).toBe("");
  });
});
