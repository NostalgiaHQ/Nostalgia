import { describe, expect, it } from "vitest";
import { type ListDraft, listLines, roleLine } from "@nostalgia/protocol/admins";
import { type Bar, barKey, CLOSED_BAR, itemsOf, openBar } from "../../shared/adminBar";
import { NO_ADMIN, withAdminLine } from "../../shared/adminSeen";
import { quakeBar } from "./admin";
import { withAdminPreview } from "./adminPreview";
import { previewFlags } from "./flagPreview";
import { type HudState, withCommand, withConfig } from "./match";
import { previewArena } from "./preview";
import { CONFIG } from "./servertext";
import { previewTeam } from "./teamPreview";

const LISTS: ListDraft = {
  role: "admin",
  bots: true,
  map: "q3dm7",
  players: { 1: { userid: 4, role: "admin", bot: false }, 2: { userid: 9, role: "none", bot: true } },
  maps: Array.from({ length: 30 }, (_, i) => ({ name: `q3a_long_map_name_${i}`, minutes: i ? i : null })),
};
const said = (state: HudState, line: string) => withCommand(state, `oa "${line}"`, 0);

describe("what the server tells an admin's page", () => {
  it("is their role, and lists that count once they are whole", () => {
    let state = said(previewArena("play", 0), roleLine("admin"));
    expect(state.admin).toMatchObject({ role: "admin", lists: null });
    const lines = listLines(LISTS);
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThan(200);
    for (const line of lines.slice(0, -1)) state = said(state, line);
    expect(state.admin.lists).toBeNull();
    state = said(state, lines.at(-1)!);
    expect(state.admin.lists).toEqual(LISTS);
  });

  it("stays over a change of map, and goes with the role", () => {
    const state = said(previewArena("play", 0), roleLine("moderator"));
    expect(withConfig(state, CONFIG.reset, "").admin.role).toBe("moderator");
    expect(said(state, roleLine("none")).admin).toBe(NO_ADMIN);
  });

  it("is nothing when the line isn't one of these", () => {
    expect(withAdminLine(NO_ADMIN, "hello")).toBe(NO_ADMIN);
  });

  it("shows in the chat what the server says to everyone", () => {
    const state = withCommand(previewArena("play", 0), 'print "server: Mod slew Bob.\n"', 5);
    expect(state.chat.at(-1)).toMatchObject({ name: null, text: "Mod slew Bob." });
  });
});

describe("the bar over Quake III Arena", () => {
  const labels = (state: HudState, bar: Bar = openBar(CLOSED_BAR, "owner")) =>
    itemsOf(bar, quakeBar(state)).map(({ key, label }) => (key ? `${key} ${label}` : label));
  /** The level of the first player whose name matches. */
  const on = (state: HudState, name: RegExp) => {
    const player = quakeBar(state).players.find((p) => name.test(p.name))!;
    return labels(state, {
      ...openBar(CLOSED_BAR, "owner"),
      stack: [{ kind: "search" }, { kind: "player", index: player.index }],
    });
  };
  const map = (name: string): Bar => ({
    ...openBar(CLOSED_BAR, "owner"),
    stack: [{ kind: "search" }, { kind: "map", name }],
  });

  it("has no rounds, and a vote on one map from the map itself", () => {
    const state = withAdminPreview(previewArena("play", 0));
    expect(labels(state)).toContain("Restart the match");
    expect(labels(state).join()).not.toMatch(/round|map vote/i);
    expect(labels(state, map("q3dm17"))).toEqual(["C Change to q3dm17 now", "V Ask the players to vote for it"]);
    expect(labels(state, map("q3dm7"))).toEqual(["This is the map now."]);
    const vote = barKey(map("q3dm17"), { code: "KeyV", key: "v", shift: false, caretAtEnd: true }, quakeBar(state));
    expect(vote.commands).toEqual(["oa_vote q3dm17"]);
  });

  it("moves players between the two sides, or out of a match without them, and never slaps", () => {
    const team = withAdminPreview(previewTeam("play", 0));
    const blue = quakeBar(team).players.find((p) => p.team === "CT")!;
    const items = on(team, new RegExp(`^${blue.name}$`));
    expect(items).toContain("R Move to the red team");
    expect(items).not.toContain("U Move to the blue team");
    const free = on(withAdminPreview(previewArena("play", 0)), /./);
    expect(free).toContain("Y Slay");
    expect(free).toContain("P Move to the spectators");
    expect(free.join()).not.toMatch(/Slap|red team|Move to the match/);
  });

  it("leaves the player out of their own list, and counts what the mode does", () => {
    const state = withAdminPreview(previewFlags("play", 0));
    const view = quakeBar(state);
    expect(view.players.some((p) => p.index === state.self)).toBe(false);
    const player = itemsOf(openBar(CLOSED_BAR, "owner"), view).find((item) => item.group === "players");
    expect(player?.detail).toMatch(/^(Red|Blue) · \d+ points?/);
  });
});
