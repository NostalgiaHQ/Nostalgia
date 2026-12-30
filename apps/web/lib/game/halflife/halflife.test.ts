import { describe, expect, it } from "vitest";
import type { PlayerInfo } from "../engine/players";
import type { Admin } from "../match/admin";
import { barView, CLOSED_BAR, itemsOf, openBar, playerText } from "../../shared/adminBar";
import { NO_WORDS } from "../match/lexicon";
import { MessageReader } from "../match/messages";
import type { Menu } from "../match/state";
import { MatchStore, Store } from "../match/store";
import { AMBER, inAmber } from "./amber";
import { ammoDials, pictureList, strip } from "./arsenal";
import { lookAt, suitListeners } from "./attach";
import { type Cooldown, followCannon, RELOAD_SLOT, timesCannon } from "./cannon";
import { type HudNumbers, NO_NUMBERS, readNumbers, suitClient } from "./client";
import { routeSuitKey, type SuitKeys } from "./keys";
import { decodeSuit } from "./messages";
import { previewSuit, SUIT_MOMENTS, SUIT_PLAYERS, type SuitMoment } from "./preview";
import {
  carriedBy,
  FLAG_SLOTS,
  FLAG_STATES,
  flagPlace,
  type Flags,
  flagSays,
  type FlagState,
  type FlagTeam,
  NEWS_MS,
  withFlags,
} from "./flags";
import { isOut, lampsOf, PHASES, ROUND_SLOTS, roundSays, roundSeconds, withRound } from "./round";
import { board, clockText, matchLine, ordinal, scoreWord, standing } from "./standing";
import {
  alive,
  chatDraft,
  flagTeamOf,
  freshPickups,
  initialSuit,
  PICKUP_MS,
  pickupText,
  sideOf,
  suitBar,
  withNumbers,
} from "./state";

const text = (s: string) => [...new TextEncoder().encode(s), 0];
const bytes = (...parts: (number | number[])[]) => Uint8Array.from(parts.flat().map((n) => n & 0xff));
const short = (n: number) => [n & 0xff, (n >> 8) & 0xff];

/** A match as attachSuit has it, with messages sent by hand. */
function match(numbers: Partial<HudNumbers> = {}) {
  const store = new MatchStore();
  const suit = new Store(initialSuit());
  let now = 1000;
  const changed: string[] = [];
  const hud = { ...NO_NUMBERS, ...numbers };
  const cannon = followCannon();
  const listeners = suitListeners({
    store,
    suit,
    rotate: (map) => changed.push(map),
    chat: {
      words: NO_WORDS,
      nameOf: (index) => SUIT_PLAYERS.find((p) => p.index === index)?.name,
      teamOf: (index) => sideOf(suit.get(), index),
    },
    hudText: (b) => new TextDecoder().decode(b),
    now: () => now,
  });
  const look = (change: Partial<HudNumbers> = {}, left = 0) => {
    Object.assign(hud, change);
    lookAt({ read: () => ({ ...hud }), cannonWait: () => left }, store, suit, cannon, now);
  };
  look();
  return {
    store,
    suit,
    changed,
    look,
    wait: (ms: number) => (now += ms),
    /** Sends a message; whether the game gets it too. */
    send: (name: string, ...parts: (number | number[])[]) => listeners[name]!(bytes(...parts)) !== false,
  };
}

const weapon = (
  name: string,
  ammo: number,
  max: number,
  slot: number,
  position: number,
  id: number,
  second = [255, 255],
) => [text(name), ammo, max, second, slot, position, id, 0].flat();
const MP5 = weapon("weapon_9mmAR", 1, 250, 2, 0, 4, [3, 10]);
const CROWBAR = weapon("weapon_crowbar", 255, 255, 0, 0, 1);
const SHOTGUN = weapon("weapon_shotgun", 5, 125, 2, 1, 7);
const bit = (...ids: number[]) => ids.reduce((all, id) => all | (1 << id), 0);

describe("our client's numbers", () => {
  it("reads them in the order the client writes them, wherever they are", () => {
    const memory = new Uint8Array(64);
    const view = new DataView(memory.buffer);
    [6, -2147483642, 8, 1, 1, 402, 30, 4, 2].forEach((n, i) => view.setInt32(12 + i * 4, n, true));
    expect(readNumbers(memory, 12)).toEqual({
      selecting: 6,
      weaponBits: -2147483642,
      hidden: 8,
      intermission: true,
      teamplay: true,
      secondsLeft: 402,
      fragLimit: 30,
      observing: 4,
      watched: 2,
    });
    view.setInt32(12 + 5 * 4, -1, true);
    expect(readNumbers(memory, 12).secondsLeft).toBeNull();
  });

  it("leaves another build of the client its own HUD", () => {
    const rt = {
      memory: new WebAssembly.Memory({ initial: 1 }),
      table: new WebAssembly.Table({ initial: 1, element: "anyfunc" }),
      exports: { malloc: () => 8, free: () => {}, dlsym: () => 0 },
      staticData: { from: 0, to: 0 },
    };
    expect(suitClient(rt)).toBeUndefined();
  });
});

describe("weapons and ammunition", () => {
  it("reads a weapon with one kind of ammunition, two, or none", () => {
    const read = (parts: number[]) => decodeSuit.WeaponList(new MessageReader(bytes(parts)));
    expect(read(MP5)).toEqual({
      name: "weapon_9mmAR",
      ammo: { type: 1, max: 250 },
      second: { type: 3, max: 10 },
      slot: 2,
      position: 0,
      id: 4,
    });
    expect(read(CROWBAR)).toMatchObject({ ammo: null, second: null, slot: 0, id: 1 });
  });

  it("shows the clip against what is carried, and the second ammunition", () => {
    const m = match();
    m.send("WeaponList", MP5);
    m.send("AmmoX", 1, 150);
    m.send("AmmoX", 3, 4);
    m.send("CurWeapon", 1, 4, 38);
    expect(ammoDials(m.suit.get())).toEqual({
      main: { value: 38, label: "of 150", fill: 38 / 50 },
      second: { value: 4, label: "Grenades", fill: 0.4 },
    });
  });

  it("shows no ammunition for the crowbar, none in hand, or once dead", () => {
    const m = match();
    m.send("WeaponList", CROWBAR);
    m.send("CurWeapon", 1, 1, 255);
    expect(ammoDials(m.suit.get())).toEqual({ main: null, second: null });
    m.send("CurWeapon", 0, 255, 255);
    expect(m.suit.get().active).toBe(0);
    expect(ammoDials(m.suit.get()).main).toBeNull();
  });

  it("counts a clip of a weapon that isn't in hand without taking it in hand", () => {
    const m = match();
    m.send("WeaponList", MP5);
    m.send("WeaponList", SHOTGUN);
    m.send("CurWeapon", 1, 4, 50);
    m.send("CurWeapon", 0, 7, 3);
    expect(m.suit.get()).toMatchObject({ active: 4, clips: { 4: 50, 7: 3 } });
  });

  it("shows one weapon a slot, and all of a slot while the player looks through it", () => {
    const m = match({ weaponBits: bit(1, 4, 7, 31) });
    for (const w of [SHOTGUN, MP5, CROWBAR, weapon("weapon_rpg", 6, 5, 3, 0, 8)]) m.send("WeaponList", w);
    m.send("CurWeapon", 1, 4, 50);
    const names = () =>
      strip(m.suit.get()).map((s) => [s.key, ...s.weapons.map((w) => (w.chosen ? `>${w.id}` : w.id))]);
    // The RPG isn't carried, and the suit itself is no weapon.
    expect(names()).toEqual([
      [1, 1],
      [3, ">4"],
    ]);
    m.look({ selecting: 7 });
    expect(names()).toEqual([
      [1, 1],
      [3, 4, ">7"],
    ]);
    expect(strip(m.suit.get())[1]!.weapons.map((w) => w.empty)).toEqual([false, true]);
    // The list open on an empty slot: what is in hand stays chosen.
    m.look({ selecting: -1 });
    expect(names()[1]).toEqual([3, ">4"]);
  });

  it("draws the game's pictures in amber, without the faint box they lie on", () => {
    const at = (alpha: number) => [255, 255, 255, alpha];
    const { data } = inAmber({ width: 4, height: 1, data: Uint8ClampedArray.from([0, 47, 119, 250].flatMap(at)) });
    expect([...data]).toEqual([0, 0, 128, 255].flatMap((alpha) => [...AMBER, alpha]));
  });

  it("finds the game's pictures by the name of their file", () => {
    expect(pictureList("weapon_9mmAR")).toBe("weapon_9mmar");
  });
});

describe("the tau cannon in Instagib", () => {
  const GAUSS = weapon("weapon_gauss", 7, 100, 3, 1, 9);
  const armed = (reload?: number) => {
    const m = match();
    for (const w of [GAUSS, CROWBAR]) m.send("WeaponList", w);
    m.send("AmmoX", 7, 100);
    m.send("CurWeapon", 1, 9, 255);
    if (reload !== undefined) m.send("StatusValue", RELOAD_SLOT, short(reload));
    return m;
  };

  it("keeps its dial where the game has its own rules, and no wait is followed", () => {
    const m = armed();
    m.look({}, 180);
    expect(m.suit.get().cannon).toBeNull();
    expect(ammoDials(m.suit.get()).main).toMatchObject({ value: 100 });
  });

  it("has the ring in place of the dial, for the cannon and not the crowbar", () => {
    const m = armed(1000);
    expect(timesCannon(m.suit.get())).toBe(true);
    expect(ammoDials(m.suit.get())).toEqual({ main: null, second: null });
    m.send("CurWeapon", 1, 1, 255);
    expect(timesCannon(m.suit.get())).toBe(false);
  });

  it("waits a whole second from the shot, before the server has said so", () => {
    const m = armed(1000);
    m.look({}, 170);
    expect(m.suit.get().cannon).toEqual({ from: 970, until: 1970 });
  });

  /** Each wait seen in turn, for looks of [the page's time, what is left]. */
  const follow = (...looks: [now: number, left: number][]) => {
    const cannon = followCannon();
    return [...new Set(looks.map(([now, left]) => cannon(left, 1000, now)))].filter((wait) => wait !== null);
  };
  const wait = (from: number): Cooldown => ({ from, until: from + 1000 });

  it("runs on undisturbed while the server agrees, however late it answers", () => {
    // 90 ms to the server and back, then 300 ms, when the game's own pause is over first.
    expect(follow([1000, 200], [1060, 140], [1120, 880], [1500, 510], [1900, 100], [1990, 10], [2050, 0])).toEqual([
      wait(1000),
    ]);
    expect(follow([1000, 200], [1190, 10], [1250, 0], [1310, 690], [1950, 50], [2010, 0])).toEqual([wait(1000)]);
  });

  it("isn't disturbed by a slow computer, whose frames are looked at again and again", () => {
    expect(
      follow([1000, 200], [1060, 200], [1300, 200], [1360, 900], [1600, 900], [1700, 600], [1960, 600], [2100, 50]),
    ).toEqual([wait(1000)]);
  });

  it("takes no small rise for a shot, and no shot for lost that was first seen late", () => {
    expect(follow([1000, 200], [1100, 900], [2000, 0], [2060, 60], [2120, 0])).toEqual([wait(1000)]);
    expect(follow([3000, 0], [3140, 60], [3200, 800])).toEqual([wait(3000)]);
  });

  it("starts again with the next shot, and follows a wait the server sets differently", () => {
    expect(follow([1000, 200], [1500, 500], [1990, 60], [2010, 190], [2100, 900])).toEqual([wait(1000), wait(2000)]);
    // Taking the cannon in hand takes half a second.
    expect(follow([5000, 500], [5060, 440])).toEqual([wait(4500)]);
    // A charged shot: only the server's answer tells of it.
    expect(follow([7000, 0], [7100, 930])).toEqual([wait(7030)]);
  });
});

describe("pickups", () => {
  it("names what was picked up, adds the same ammunition up, and lets it go", () => {
    const m = match();
    m.send("WeaponList", MP5);
    m.send("WeapPickup", 4);
    m.send("AmmoPickup", 1, 25);
    m.wait(1000);
    m.send("AmmoPickup", 1, 50);
    m.send("AmmoPickup", 3, 2);
    m.send("ItemPickup", text("item_battery"));
    const { pickups } = m.suit.get();
    expect(pickups.map(pickupText)).toEqual(["+ MP5", "+ 75 9mm rounds", "+ 2 MP5 grenades", "+ Suit battery"]);
    expect(new Set(pickups.map((p) => p.id)).size).toBe(4);
    expect(freshPickups(pickups, 1000 + PICKUP_MS).map(pickupText)[0]).toBe("+ 75 9mm rounds");
    expect(freshPickups(pickups, 2000 + PICKUP_MS)).toEqual([]);
  });
});

describe("teams and places", () => {
  const people: PlayerInfo[] = SUIT_PLAYERS;
  const score = (m: ReturnType<typeof match>, index: number, frags: number) =>
    m.send("ScoreInfo", index, short(frags), short(0), short(0), short(0));

  it("puts everyone in one list where they play alone, and shares a place", () => {
    const m = match();
    for (const [i, frags] of [18, 21, 18, -1].entries()) score(m, i + 1, frags);
    const now = board(people, m.store.get(), m.suit.get());
    expect(now.teams).toHaveLength(1);
    expect(now.teams[0]!.rows.map((r) => [r.index, r.frags])).toEqual([
      [2, 21],
      [1, 18],
      [3, 18],
      [5, 0],
      [4, -1],
    ]);
    expect(standing(now)).toEqual({ place: 2, frags: 18 });
    expect(m.store.get().players[1]).toMatchObject({ team: "T", squad: "" });
  });

  it("groups a team match by the server's teams, named for players to read", () => {
    const m = match({ teamplay: true });
    m.send("TeamNames", 2, text("hgrunt"), text("scientist"));
    for (const { index, model } of people) m.send("TeamInfo", index, text(model));
    for (const [i, frags] of [18, 21, 14, 9, 6].entries()) score(m, i + 1, frags);
    const now = board(people, m.store.get(), m.suit.get());
    expect(now.teams.map((t) => [t.name, t.side, t.frags, t.rows.length])).toEqual([
      ["Soldiers", "T", 38, 3],
      ["Scientists", "CT", 30, 2],
    ]);
    expect(m.store.get().players[2]).toMatchObject({ team: "CT", squad: "Scientists", frags: 21 });
  });

  it("takes the sides again once the client says it is a team match", () => {
    const m = match();
    m.send("TeamNames", 2, text("hgrunt"), text("scientist"));
    m.send("TeamInfo", 2, text("scientist"));
    expect(m.store.get().players[2]!.team).toBe("T");
    m.look({ teamplay: true });
    expect(m.store.get().players[2]!.team).toBe("CT");
  });

  it("keeps a spectator out of the places", () => {
    const m = match();
    m.send("TeamInfo", 2, text(""));
    score(m, 2, 40);
    score(m, 1, 3);
    const now = board(people, m.store.get(), m.suit.get());
    expect(now.spectators.map((r) => r.index)).toEqual([2]);
    expect(standing(now)?.place).toBe(1);
  });

  it("says places, times and the match in words", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 102, 111].map(ordinal).join(" ")).toBe(
      "1st 2nd 3rd 4th 11th 12th 13th 21st 102nd 111th",
    );
    expect([0, 59, 402, 3909].map(clockText)).toEqual(["0:00", "0:59", "6:42", "1:05:09"]);
    expect(matchLine("crossfire", { ...NO_NUMBERS, secondsLeft: 402, fragLimit: 30 })).toBe(
      "crossfire · 6:42 left · first to 30",
    );
    expect(matchLine("crossfire", NO_NUMBERS)).toBe("crossfire");
  });
});

describe("the admin bar on Half-Life", () => {
  const admin = { role: "admin" as const, lists: null };
  const offers = (teams: string[]) => {
    const m = match({ teamplay: teams.length > 0 });
    m.send("TeamNames", teams.length, ...teams.map(text));
    for (const { index, model } of SUIT_PLAYERS) m.send("TeamInfo", index, text(teams.length ? model : "robo"));
    const lists = {
      bots: false,
      map: "crossfire",
      maps: [],
      players: { 2: { index: 2, userid: 12, role: "none" as const, bot: false } },
    };
    const view = barView({ ...admin, lists } as unknown as Admin, SUIT_PLAYERS, m.store.get().players, suitBar(teams));
    const search = openBar(CLOSED_BAR, "admin");
    return {
      commands: itemsOf(search, view).map((i) => i.id),
      player: itemsOf({ ...search, stack: [...search.stack, { kind: "player", index: 2 }] }, view).map((i) => i.label),
      runs: itemsOf({ ...search, stack: [...search.stack, { kind: "player", index: 2 }] }, view).flatMap((i) =>
        i.does.kind === "run" ? i.does.commands : [],
      ),
      newMap: itemsOf(search, view).find((i) => i.id === "newgame")?.detail,
      words: view.players.find((p) => p.index === 2) && playerText(view.players.find((p) => p.index === 2)!),
    };
  };

  it("has no round to restart, and moves players between the match's own teams", () => {
    const { commands, player, runs, words, newMap } = offers(["hgrunt", "scientist"]);
    expect(commands).not.toContain("restart");
    expect(newMap).toBe("Scores and the map timer start over");
    expect(player.filter((label) => label.startsWith("Move"))).toEqual([
      "Move to the soldiers",
      "Move to the spectators",
    ]);
    expect(runs).toContain("oa_team 12 hgrunt");
    expect(words).toBe("Scientists · 0 kills");
  });

  it("only moves players to the spectators where everyone plays alone", () => {
    const { player, words } = offers([]);
    expect(player.filter((label) => label.startsWith("Move"))).toEqual(["Move to the spectators"]);
    expect(words).toBe("0 kills");
  });
});

describe("the server's messages", () => {
  it("puts a death in the feed and marks nobody dead, since no message says they are back", () => {
    const m = match();
    m.send("ScoreInfo", 2, short(1), short(0), short(0), short(0));
    expect(m.send("DeathMsg", 1, 2, text("gauss"))).toBe(true);
    expect(m.store.get().kills).toMatchObject([{ killer: 1, victim: 2, weapon: "gauss", headshot: false }]);
    expect(m.store.get().players[2]!.dead).toBe(false);
  });

  it("splits a line of chat into who said it and what, and keeps it from the game", () => {
    const m = match();
    expect(m.send("SayText", 3, 2, text("Gina: top: now\n"))).toBe(false);
    m.send("SayText", 3, 2, text("(TEAM) Gina: help\n"));
    m.send("SayText", 3, 2, text("[Admin] The map changes\n"));
    expect(m.store.get().chat.map(({ name, tags, spans }) => [name, tags.join(), spans[0]!.text])).toEqual([
      ["Gina", "", "top: now"],
      ["Gina", "team", "help"],
      ["", "", "[Admin] The map changes"],
    ]);
    expect(
      chatDraft(
        { sender: 3, text: "\u0002Gina:  \n" },
        () => "Gina",
        () => "T",
      ),
    ).toBeNull();
  });

  it("shows notices and announcements itself, and leaves the centre of the screen to the game", () => {
    const m = match();
    expect(m.send("TextMsg", 1, text("Gina has joined the game\n"))).toBe(false);
    expect(m.store.get().chat.at(-1)?.spans[0]?.text).toBe("Gina has joined the game");
    expect(m.send("TextMsg", 4, text("Hello"))).toBe(true);
    expect(m.send("HudText", [...new TextEncoder().encode("Gina: Godlike!")])).toBe(false);
    expect(m.store.get().announcement?.shout).toMatchObject({ kind: "streak", who: "Gina" });
    expect(m.send("HudText", [...new TextEncoder().encode("Welcome")])).toBe(true);
  });

  it("shows plugin menus and numbers itself", () => {
    const m = match();
    expect(m.send("ShowMenu", short(3), 255, 0, text("Vote kick Gina?\n\n1. Yes\n2. No"))).toBe(false);
    expect(m.store.get().menu?.kind).toBe("text");
    expect(m.send("StatusValue", 42, short(1))).toBe(false);
    expect(m.store.get().voteKick?.state).toBe("ready");
    // Health still reaches the game, which draws where the hit came from.
    expect(m.send("Health", 40)).toBe(true);
    expect(m.store.get().hud.health).toBe(40);
  });

  it("follows the server's map change", async () => {
    const m = match();
    expect(m.send("TextMsg", 2, text("[nostalgia-map] change bounce\n"))).toBe(false);
    await Promise.resolve();
    expect(m.changed).toEqual(["bounce"]);
  });
});

describe("the suit's keys", () => {
  const keys = (change: Partial<SuitKeys> = {}): SuitKeys => ({
    menu: null,
    admin: null,
    voteKick: false,
    carrying: false,
    ...change,
  });
  const menu = { kind: "text", menu: {}, text: "", keys: 0b11, closesAt: null } as unknown as Menu;

  it("leaves the game its own keys, the number keys and voice among them", () => {
    for (const code of ["Digit3", "KeyK", "KeyM", "KeyB", "KeyF", "F2", "KeyW"])
      expect(routeSuitKey(code, true, keys()), code).toEqual({ take: false });
  });

  it("opens the admin bar on servers with admins, and never the console", () => {
    expect(routeSuitKey("F2", true, keys({ admin: "none" }))).toEqual({ take: true, admin: true });
    expect(routeSuitKey("Backquote", true, keys({ admin: "none" }))).toEqual({ take: true });
    expect(routeSuitKey("Backquote", true, keys({ admin: "owner" }))).toEqual({ take: true, admin: true });
    expect(routeSuitKey("Backquote", true, keys())).toEqual({ take: true });
  });

  it("asks for a vote kick only while its button shows", () => {
    expect(routeSuitKey("KeyK", true, keys({ voteKick: true })).commands).toEqual(["votekick"]);
  });

  it("picks in an open menu, and closes it before it pauses", () => {
    expect(routeSuitKey("Digit2", true, keys({ menu }))).toMatchObject({ commands: ["menuselect 2"], closeMenu: true });
    expect(routeSuitKey("Digit5", true, keys({ menu }))).toEqual({ take: true });
    expect(routeSuitKey("Digit2", false, keys({ menu }))).toEqual({ take: true });
    expect(routeSuitKey("KeyW", true, keys({ menu }))).toEqual({ take: false });
    expect(routeSuitKey("Escape", true, keys({ menu }))).toEqual({ take: true, closeMenu: true });
    expect(routeSuitKey("Escape", true, keys())).toEqual({ take: true, pause: true });
  });

  it("holds the scoreboard, and opens the chat and the FPS counter", () => {
    expect(routeSuitKey("Tab", true, keys())).toEqual({ take: true, scoreboard: true });
    expect(routeSuitKey("Tab", false, keys())).toEqual({ take: true, scoreboard: false });
    expect(routeSuitKey("KeyU", true, keys())).toEqual({ take: true, chat: "team" });
    expect(routeSuitKey("KeyF", true, keys(), true)).toEqual({ take: true, fps: true });
  });
});

describe("Last Man Standing's rounds", () => {
  /** What the server tells a player: the phase, its time in tenths, and who plays and lives, a bit each. */
  const tell = (
    m: ReturnType<typeof match>,
    phase: (typeof PHASES)[number],
    tenths: number,
    playing = 0,
    alive = 0,
  ) => {
    const half = (bits: number, upper: number) => short((bits >>> (16 * upper)) & 0xffff);
    const say = (slot: number, value: number[]) => m.send("StatusValue", slot, value);
    say(ROUND_SLOTS.tenths, short(tenths));
    for (const upper of [0, 1]) {
      say(ROUND_SLOTS.playing + upper, half(playing, upper));
      say(ROUND_SLOTS.alive + upper, half(alive, upper));
    }
    say(ROUND_SLOTS.phase, short(PHASES.indexOf(phase)));
    return m.suit.get().round!;
  };

  it("are none until a server speaks of them", () => {
    const m = match();
    m.send("StatusValue", RELOAD_SLOT, short(1000));
    expect(m.suit.get().round).toBeNull();
    expect(scoreWord(m.suit.get(), 1)).toBe("frag");
    tell(m, "live", 0, 0b11, 0b11);
    expect(scoreWord(m.suit.get(), 1)).toBe("win");
    expect(scoreWord(m.suit.get(), 3)).toBe("wins");
  });

  it("has a lamp for each player, up to the thirty-second", () => {
    const bits = 0x80018001 | 0;
    const round = tell(match(), "live", 0, bits, bits & ~0x8000);
    expect(lampsOf(round)).toEqual([
      { player: 1, alive: true },
      { player: 16, alive: false },
      { player: 17, alive: true },
      { player: 32, alive: true },
    ]);
    expect([1, 2, 16, 32].map((player) => isOut(round, player))).toEqual([false, false, true, false]);
  });

  it("marks who fell on the scoreboard, without calling them spectators", () => {
    const m = match();
    tell(m, "live", 0, 0b11111, 0b11101);
    const { teams, spectators } = board(SUIT_PLAYERS, m.store.get(), m.suit.get());
    expect(spectators).toEqual([]);
    expect(teams[0]!.rows.filter((row) => row.dead).map((row) => row.name)).toEqual(["Barney"]);
  });

  it("keeps the round's time on the clock through the leak, and stops it at the end", () => {
    const m = match();
    const live = tell(m, "live", 475, 0b11, 0b11);
    expect(roundSeconds(live, 1000)).toBe(47);
    expect(roundSeconds(live, 1000 + 72_500)).toBe(120);
    m.wait(72_500);
    const leak = tell(m, "leak", 1200, 0b11, 0b11);
    expect(roundSeconds(leak, 73_500 + 4000)).toBe(124);
    m.wait(4000);
    expect(roundSeconds(tell(m, "over", 1240, 0b11, 0b01), 200_000)).toBe(124);
    expect(roundSeconds(tell(m, "countdown", 0, 0b11, 0b11), 200_000)).toBeNull();
  });

  it("says what goes on: the countdown, the leak for five seconds, and the winner", () => {
    const m = match();
    const words = {
      me: 1,
      nameOf: (player: number) => SUIT_PLAYERS.find((p) => p.index === player)?.name,
      winsOf: () => 4,
      limit: 10,
    };
    const says = (round: Parameters<typeof roundSays>[0], now: number) => roundSays(round, now, words);
    const counting = tell(m, "countdown", 0, 0b11, 0b11);
    expect([1000, 1999, 2001, 3999, 9000].map((now) => says(counting, now)?.title)).toEqual(["3", "3", "2", "1", "1"]);
    expect(says(counting, 1000)?.text).toBe("2 players in this round");
    expect(says(tell(m, "live", 0, 0b11, 0b11), 1000)).toBeNull();
    const leak = tell(m, "leak", 1200, 0b11, 0b11);
    expect(says(leak, 5999)).toMatchObject({ title: "Radiation leak", warn: true });
    expect(says(leak, 6000)).toBeNull();
    m.send("StatusValue", ROUND_SLOTS.winner, short(3));
    expect(says(tell(m, "over", 1240), 1000)).toEqual({
      title: "Gina is the last one standing",
      text: "4 wins, first to 10",
    });
    m.send("StatusValue", ROUND_SLOTS.winner, short(1));
    expect(says(m.suit.get().round!, 1000)?.title).toBe("You are the last one standing");
    m.send("StatusValue", ROUND_SLOTS.winner, short(0));
    expect(says(m.suit.get().round!, 1000)?.title).toBe("Nobody is left standing");
  });

  it("hears a death again without starting its phase anew", () => {
    const m = match();
    const since = tell(m, "leak", 1200, 0b111, 0b111).since;
    m.wait(3000);
    expect(tell(m, "leak", 1230, 0b111, 0b011).since).toBe(since);
    const round = m.suit.get().round;
    expect(withRound(round, 42, 1, 0)).toBe(round);
  });
});

describe("Capture the Flag", () => {
  const { flags: FLAGS_AT, scores: SCORES_AT } = FLAG_SLOTS;
  type Told = readonly [state: FlagState, carrier?: number, seconds?: number, place?: number];
  /** What the server tells a player: both scores, then each flag, its state last. */
  const tell = (m: ReturnType<typeof match>, blue: Told, red: Told, score: readonly [number, number] = [0, 0]) => {
    const say = (slot: number, value: number) => m.send("StatusValue", slot, short(value));
    score.forEach((value, team) => say(SCORES_AT + team, value));
    [blue, red].forEach(([state, carrier = 0, seconds = 0, place = 0], team) => {
      const at = FLAGS_AT + team * 4;
      [place, seconds, carrier, FLAG_STATES.indexOf(state)].forEach((value, i) => say(at + 3 - i, value));
    });
    return m.suit.get().flags!;
  };
  const nameOf = (player: number) => SUIT_PLAYERS.find((p) => p.index === player)?.name;
  const says = (flags: Flags, now = 1000, team: FlagTeam | null = 0) => flagSays(flags, now, { me: 1, team, nameOf });

  it("has no flags until a server speaks of them, and what was so before we joined is no news", () => {
    const m = match();
    m.send("StatusValue", RELOAD_SLOT, short(1000));
    expect(m.suit.get().flags).toBeNull();
    const flags = tell(m, ["carried", 2, 0, 70], ["home", 0, 0, 100], [3, 2]);
    expect(flags).toMatchObject({ score: [3, 2], news: null });
    expect(flags.flags[0]).toMatchObject({ state: "carried", carrier: 2, place: 70 });
    expect(scoreWord(m.suit.get(), 2)).toBe("points");
  });

  it("tells each of the two teams what happened in its own words, for four seconds", () => {
    const m = match();
    tell(m, ["home"], ["home"]);
    const mine = tell(m, ["home"], ["carried", 1]);
    expect(says(mine)).toEqual({ title: "You have the red flag", text: "Bring it to your own", team: 1 });
    expect(says(mine, 1000 + NEWS_MS)).toBeNull();
    const both = tell(m, ["carried", 2], ["carried", 1]);
    expect(says(both)).toEqual({ title: "Barney has your flag", text: "You can’t score until it is back", team: 0 });
    expect(says(both, 1000, 1)?.title).toBe("Barney has the blue flag");
    const down = tell(m, ["dropped", 0, 30], ["carried", 1]);
    expect(says(down)).toMatchObject({ title: "Your flag is on the ground", text: "Touch it to send it home" });
    expect(says(down, 1000, 1)).toMatchObject({ text: "Take it before they send it home" });
    expect(says(down, 1000, null)).toEqual({ title: "The blue flag is on the ground", team: 0 });
    expect(says(tell(m, ["home"], ["carried", 1]))?.title).toBe("Your flag is home again");
  });

  it("knows a capture from a flag that only came home", () => {
    const m = match();
    tell(m, ["home"], ["home"]);
    tell(m, ["home"], ["carried", 1]);
    const scored = tell(m, ["home"], ["home"], [1, 0]);
    expect(says(scored)).toEqual({ title: "Blue scores", text: "You captured the red flag", team: 0 });
    expect(says(scored, 1000, 1)?.text).toBe("You captured your flag");
    tell(m, ["home"], ["carried", 3], [1, 0]);
    // The map killed the carrier.
    expect(tell(m, ["home"], ["home"], [1, 0]).news).toMatchObject({ what: "returned", by: 0 });
  });

  it("says that ours has to come home first, when both are away", () => {
    const m = match();
    tell(m, ["home"], ["home"]);
    tell(m, ["carried", 2], ["home"]);
    expect(says(tell(m, ["carried", 2], ["carried", 1]))?.text).toContain("come home before you can score");
  });

  it("is no news when the server says it all again, as at each spawn", () => {
    const m = match();
    tell(m, ["home"], ["home"]);
    const flags = tell(m, ["dropped", 0, 12, 40], ["home"]);
    m.wait(500);
    expect(tell(m, ["dropped", 0, 12, 40], ["home"])).toBe(flags);
    expect(withFlags(flags, 42, 1, 0)).toBe(flags);
    expect(withFlags(null, 42, 1, 0)).toBeNull();
  });

  it("counts captures for the teams and points for the players, by the teams' own names", () => {
    const { suit, match: state } = previewSuit("flagScores", 0);
    const { teams } = board(SUIT_PLAYERS, state, suit);
    expect(teams.map(({ name, frags, side }) => [name, frags, side])).toEqual([
      ["Blue", 3, "T"],
      ["Red", 2, "CT"],
    ]);
    expect(teams.map(({ side }) => flagTeamOf(side))).toEqual([0, 1]);
    expect(flagTeamOf("SPECTATOR")).toBeNull();
    expect(suitBar(["blue", "red"]).teams.map(({ name }) => name)).toEqual(["the blue team", "the red team"]);
  });

  it("drops the flag with G only while we carry it", () => {
    const { suit } = previewSuit("flagMine", 0);
    expect(carriedBy(suit.flags, 1)).toBe(1);
    expect(carriedBy(suit.flags, 2)).toBeNull();
    expect(carriedBy(null, 1)).toBeNull();
    const keys = { menu: null, admin: null, voteKick: false };
    expect(routeSuitKey("KeyG", true, { ...keys, carrying: true })).toEqual({ take: true, commands: ["dropflag"] });
    expect(routeSuitKey("KeyG", true, { ...keys, carrying: false })).toEqual({ take: false });
  });

  it("says where both flags are to those who can't see the line", () => {
    const { flags } = previewSuit("flagDown", 0).suit;
    expect(flagPlace(flags!.flags[0], 0, nameOf)).toBe("blue flag: on the ground, 24 seconds left");
    expect(flagPlace(flags!.flags[1], 1, nameOf)).toBe("red flag: Gordon has it");
  });
});

describe("being alive", () => {
  it("is having health and a body, in a match that isn't over", () => {
    const { suit, match: state } = previewSuit("play", 0);
    expect(alive(state, suit)).toBe(true);
    expect(alive(state, withNumbers(suit, { ...suit.numbers, observing: 4 }))).toBe(false);
    expect(alive(state, withNumbers(suit, { ...suit.numbers, intermission: true }))).toBe(false);
    expect(alive(previewSuit("down", 0).match, suit)).toBe(false);
  });

  it("has a preview of every moment", () => {
    for (const moment of Object.keys(SUIT_MOMENTS) as SuitMoment[]) {
      const { suit, match: state } = previewSuit(moment, 0);
      expect(strip(suit).length, moment).toBeGreaterThan(moment === "instagib" ? 1 : 3);
      expect(board(SUIT_PLAYERS, state, suit).teams.length, moment).toBe(suit.numbers.teamplay ? 2 : 1);
      expect(state.chat, moment).toHaveLength(1);
    }
    expect(previewSuit("shout", 0).match.announcement).not.toBeNull();
  });
});
