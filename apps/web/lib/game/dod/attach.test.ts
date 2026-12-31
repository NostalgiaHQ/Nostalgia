import { describe, expect, it } from "vitest";
import { MatchStore, Store } from "../match/store";
import { frontListeners } from "./attach";
import { initialFront, KILLER_SLOTS } from "./state";

const text = (s: string) => [...new TextEncoder().encode(s), 0];
const short = (n: number) => [n & 0xff, (n >> 8) & 0xff];
const coord = (n: number) => short(Math.round(n * 8));

const ME = 1;

/** A match as attachFront has it, with messages sent by hand. */
function match() {
  const store = new MatchStore();
  const front = new Store(initialFront());
  let now = 1000;
  const changed: string[] = [];
  const listeners = frontListeners({
    store,
    front,
    me: () => ME,
    rotate: (map) => changed.push(map),
    hudText: (b) => new TextDecoder().decode(b).replaceAll("\0", "").trim(),
    now: () => now,
  });
  return {
    store,
    front,
    changed,
    wait: (ms: number) => (now += ms),
    /** Sends a message; whether the game gets it too. */
    send: (name: string, ...parts: (number | number[])[]) =>
      listeners[name]!(Uint8Array.from(parts.flat().map((n) => n & 0xff))) !== false,
  };
}
type Match = ReturnType<typeof match>;

/** Player, flags, kills, deaths, class, team, status. */
const joins = (m: Match, player: number, team: number, status = 0) =>
  m.send("ScoreInfo", player, 2, 5, 3, 1, team, status);

describe("the server's messages", () => {
  it("reach the game too, which needs them for its own weapons", () => {
    const m = match();
    expect(m.send("Health", 76)).toBe(true);
    expect(m.send("CurWeapon", 1, 5, 8)).toBe(true);
    expect(m.store.get().hud.health).toBe(76);
  });

  it("put the players on the shared sides, the allies on T's", () => {
    const m = match();
    joins(m, 1, 1);
    joins(m, 2, 2, 1);
    joins(m, 3, 3);
    const { players } = m.store.get();
    expect(players[1]).toMatchObject({ team: "T", frags: 5, deaths: 3, dead: false });
    expect(players[2]).toMatchObject({ team: "CT", dead: true });
    expect(players[3]).toMatchObject({ team: "SPECTATOR" });
    m.send("PTeam", 1, 2);
    expect(m.store.get().players[1]).toMatchObject({ team: "CT", frags: 5 });
    m.send("Frags", 1, short(6));
    expect(m.store.get().players[1]?.frags).toBe(6);
  });

  it("read scores of one byte and of two", () => {
    const m = match();
    m.send("ScoreInfoLong", 4, short(300), short(260), short(270), 1, 1, 0);
    expect(m.front.get().standings[4]).toEqual({ team: 1, playerClass: 1, flags: 300, status: 0 });
    m.send("ScoreShort", 4, short(301), short(261), short(270), 1);
    expect(m.front.get().standings[4]).toMatchObject({ flags: 301, status: 1, playerClass: 1 });
    expect(m.store.get().players[4]).toMatchObject({ frags: 261, dead: true });
  });

  it("give each side its score", () => {
    const m = match();
    m.send("TeamScore", 1, short(84));
    m.send("TeamScore", 2, short(71));
    m.send("TeamScore", 3, short(5));
    expect(m.store.get().teams).toMatchObject({ T: 84, CT: 71 });
  });

  it("tell who killed us, and then from how far and with what health left", () => {
    const m = match();
    m.send("NosStatus", KILLER_SLOTS.metres, short(12));
    expect(m.front.get().killer).toBeNull();
    m.send("DeathMsg", 5, 2, 17);
    expect(m.front.get().killer).toBeNull();
    m.send("DeathMsg", 5, ME, 17);
    m.send("NosStatus", KILLER_SLOTS.metres, short(41));
    m.send("NosStatus", KILLER_SLOTS.health, short(22));
    expect(m.front.get().killer).toEqual({ player: 5, weapon: 17, metres: 41, health: 22 });
    // The next death forgets them: a player's own has no killer.
    m.send("DeathMsg", ME, ME, 13);
    expect(m.front.get().killer).toEqual({ player: 0, weapon: 13, metres: null, health: null });
    expect(m.store.get().kills.map(({ weapon }) => weapon)).toEqual(["mg42", "mg42", "grenade"]);
  });

  it("carry a taking from its start to the flag's new owner", () => {
    const m = match();
    m.send("InitObj", 1, short(101), 2, 0, 1, 0, 1, 2, coord(-120), coord(960));
    expect(m.front.get().points).toMatchObject([{ id: 2, owner: 0, sign: "flag", x: -120, y: 960, taking: null }]);
    m.send("StartProg", 2, 1, short(12));
    expect(m.front.get().points[0]?.taking).toEqual({ side: 1, since: 1000, takes: 12_000 });
    m.send("SetObj", 2, 1);
    expect(m.front.get().points[0]).toMatchObject({ owner: 1, taking: null });
  });

  it("don't bring the plugins' announcements to the game, whose letters are not ours", () => {
    const m = match();
    expect(m.send("HudText", text("ROUND_DRAW"))).toBe(true);
    expect(m.store.get().announcement).toBeNull();
    expect(m.send("HudText", text("Rook: Multi-Kill!"))).toBe(false);
    expect(m.store.get().announcement).not.toBeNull();
  });
});
