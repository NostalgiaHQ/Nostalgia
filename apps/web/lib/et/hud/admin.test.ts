import { type ListDraft, listLines, roleLine } from "@nostalgia/protocol/admins";
import { describe, expect, it } from "vitest";
import { NO_ADMIN } from "../../shared/adminSeen";
import { type Bar, barKey, CLOSED_BAR, itemsOf, openBar } from "../../shared/adminBar";
import { answers, etBar } from "./admin";
import { readLine } from "./lines";
import { type Match, playerOf, selfOf, sideOfPlayer, withConfig, withLine } from "./match";
import { withAdminPreview } from "./preview/admin";
import { readAddress } from "./preview/address";
import { sceneOf } from "./preview/moments";

const scene = (view: string, is = ""): Match => sceneOf(readAddress({ view, is })).match;
const said = (state: Match, line: string): Match => withLine(state, readLine(`oa "${line}"`)!);
const LISTS: ListDraft = {
  role: "admin",
  bots: true,
  map: "oasis",
  players: { 1: { userid: 4, role: "admin", bot: false }, 2: { userid: 9, role: "none", bot: true } },
  maps: [
    { name: "oasis", minutes: 0 },
    { name: "fueldump", minutes: null },
  ],
};

describe("what the server tells an admin's page", () => {
  it("is their role and lists, which stay over a change of map", () => {
    let state = said(scene("play"), roleLine("admin"));
    expect(state.admin).toMatchObject({ role: "admin", lists: null });
    for (const line of listLines(LISTS)) state = said(state, line);
    expect(state.admin.lists).toEqual(LISTS);
    expect(withConfig(state, -1, "battery").admin).toBe(state.admin);
    expect(said(state, roleLine("none")).admin).toBe(NO_ADMIN);
  });
});

describe("the bar over Enemy Territory", () => {
  const state = withAdminPreview(scene("scores", "now"));
  const view = etBar(state);
  const labels = (stack: Bar["stack"]) =>
    itemsOf({ ...openBar(CLOSED_BAR, "owner"), stack }, view).map(({ key, label }) =>
      key ? `${key} ${label}` : label,
    );
  const on = (test: (client: number) => boolean) => {
    const { index } = view.players.find((player) => test(player.index))!;
    return labels([{ kind: "search" }, { kind: "player", index }]);
  };

  it("lists everyone but oneself with their side and XP", () => {
    expect(view.players).toHaveLength(state.players.size - 1);
    expect(view.players.map(({ index }) => index)).not.toContain(selfOf(state));
    for (const { index, squad, frags, userid } of view.players) {
      expect(squad).toBe({ axis: "Axis", allies: "Allies" }[sideOfPlayer(state, index)!]);
      expect(frags).toBe(state.scores!.list.find(({ client }) => client === index)?.xp ?? 0);
      expect(userid).toBe(index + 1);
    }
  });

  it("moves players to the other side, by the names the server has for them", () => {
    const axis = (client: number) => sideOfPlayer(state, client) === "axis";
    expect(on(axis)).toEqual(expect.arrayContaining(["L Move to the Allies", "P Move to the spectators"]));
    expect(on(axis)).not.toContain("X Move to the Axis");
    expect(on((client) => !axis(client))).toContain("X Move to the Axis");
    const { index } = view.players.find((player) => axis(player.index))!;
    const bar: Bar = { ...openBar(CLOSED_BAR, "owner"), stack: [{ kind: "search" }, { kind: "player", index }] };
    const step = barKey(bar, { code: "KeyL", key: "l", shift: false, caretAtEnd: true }, view);
    expect(step.commands).toEqual([`oa_team ${index + 1} Allies`]);
  });

  it("has no slaps for players, and no key twice", () => {
    for (const { index } of view.players) {
      const items = on((client) => client === index);
      expect(items.join()).not.toMatch(/Slap/);
      const keys = items.map((item) => item.split(" ")[0]);
      expect(new Set(keys).size, playerOf(state, index)?.name).toBe(keys.length);
    }
  });

  it("restarts the match, not a round, and votes on one map", () => {
    const search = labels([{ kind: "search" }]);
    expect(search).toContain("Restart the match");
    expect(search).not.toContain("Restart the round");
    expect(search).not.toContain("Start a map vote");
    expect(labels([{ kind: "search" }, { kind: "map", name: "battery" }]).join()).toMatch(/vote/i);
  });
});

describe("F2", () => {
  it("is the game's no while it asks something, and else opens the bar", () => {
    expect(answers(scene("play"))).toBe(false);
    expect(answers(scene("ask", "vote"))).toBe(true);
    expect(answers(scene("ask", "invite"))).toBe(true);
  });
});
