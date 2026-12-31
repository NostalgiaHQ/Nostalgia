// Decodes the messages Day of Defeat's server sends in a form of its own; those it shares with Counter-Strike are in
// lib/game/match/messages. Pure, so every format is unit tested. Points, teams and classes are the game's numbers.
import type { MessageReader } from "../match/messages";

const owned = (r: MessageReader) => ({ point: r.byte(), owner: r.byte() });

/** A player's whole score; `wide` where the scores are two bytes each. */
const score = (wide: boolean) => (r: MessageReader) => {
  const number = () => (wide ? r.short() : r.byte());
  return {
    player: r.byte(),
    flags: number(),
    frags: number(),
    deaths: number(),
    playerClass: r.byte(),
    team: r.byte(),
    status: r.byte(),
  };
};

export const decodeFront = {
  /** `state` is 0 for a weapon that isn't in hand; an id of 0 or less is no weapon at all. */
  CurWeapon: (r: MessageReader) => ({ state: r.byte(), id: r.char(), clip: r.char() }),
  /** Every weapon of the game, sent as a player joins. Unlike Half-Life's it has no name. */
  WeaponList: (r: MessageReader) => {
    const ammo = r.char();
    r.byte();
    r.char();
    r.byte();
    const slot = r.char();
    const position = r.char();
    const id = r.short();
    r.byte();
    const clip = r.byte();
    return { id, ammo, slot, position, clip: clip === 255 ? -1 : clip };
  },
  AmmoX: (r: MessageReader) => ({ type: r.byte(), count: r.byte() }),
  AmmoShort: (r: MessageReader) => ({ type: r.byte(), count: r.short() }),
  /** The picture of what we carry, a sprite's path; "" for nothing. */
  Object: (r: MessageReader) => ({ sprite: r.string() }),
  /** A sign for the area we stand in: 0 takes one away, 1 shows it, 2 takes all away, 255 names its picture. */
  ClientAreas: (r: MessageReader) => {
    const index = r.byte();
    const status = r.byte();
    return { index, status, sprite: status === 255 ? r.string() : "" };
  },
  /** The health of the player we aim at. */
  StatusValue: (r: MessageReader) => ({ health: r.byte() }),

  InitObj: (r: MessageReader) => ({
    points: Array.from({ length: r.byte() }, () => ({
      entity: r.short(),
      point: r.byte(),
      owner: r.byte(),
      visible: r.byte() !== 0,
      icons: [r.byte(), r.byte(), r.byte()] as const,
      x: r.coord(),
      y: r.coord(),
    })),
  }),
  SetObj: owned,
  /** `seconds` is two bytes, though the game's own client reads one. */
  StartProg: (r: MessageReader) => ({ ...owned(r), seconds: r.short() }),
  /** The same for one who joins while it goes on. */
  StartProgF: (r: MessageReader) => ({ ...owned(r), seconds: r.coord() }),
  /** Another pace, as men come and go: the time the whole of it now takes. */
  ProgUpdate: (r: MessageReader) => ({ point: r.byte(), seconds: r.coord() }),
  CancelProg: owned,
  PlayersIn: (r: MessageReader) => ({ point: r.byte(), team: r.byte(), men: r.byte(), needed: r.byte() }),
  /** The round's own clock. */
  TimerStatus: (r: MessageReader) => ({ on: r.byte() !== 0, seconds: r.coord() }),
  /** Until our side's men come back; 0 or less when nobody waits. */
  WaveTime: (r: MessageReader) => ({ seconds: r.char() }),
  RoundState: (r: MessageReader) => ({ state: r.byte() }),
  /** 1 paratroopers, 2 no waiting to come back, 4 the British (allies) or warm-up (axis). */
  GameRules: (r: MessageReader) => ({ allies: r.byte(), axis: r.byte() }),
  ClanTimer: (r: MessageReader) => ({ seconds: r.byte() }),

  ScoreInfo: score(false),
  ScoreInfoLong: score(true),
  ScoreShort: (r: MessageReader) => ({
    player: r.byte(),
    flags: r.short(),
    frags: r.short(),
    deaths: r.short(),
    status: r.byte(),
  }),
  Frags: (r: MessageReader) => ({ player: r.byte(), frags: r.short() }),
  ObjScore: (r: MessageReader) => ({ player: r.byte(), flags: r.short() }),
  PStatus: (r: MessageReader) => ({ player: r.byte(), status: r.byte() }),
  PClass: (r: MessageReader) => ({ player: r.byte(), playerClass: r.byte() }),
  PTeam: (r: MessageReader) => ({ player: r.byte(), team: r.byte() }),
  TeamScore: (r: MessageReader) => ({ team: r.byte(), score: r.short() }),
  /** `weapon` is a number of the game's own list (weapons.ts). */
  DeathMsg: (r: MessageReader) => ({ killer: r.byte(), victim: r.byte(), weapon: r.byte() }),
  /** The team and class menus, by the game's numbers for them, with which classes may be picked. */
  VGUIMenu: (r: MessageReader) => ({ menu: r.byte(), param: r.long() }),
  /** A number from our plugins, by its slot (nostalgia_hud.inc). */
  NosStatus: (r: MessageReader) => ({ index: r.byte(), value: r.short() }),
} satisfies Record<string, (r: MessageReader) => unknown>;

export type FrontMessage = {
  [N in keyof typeof decodeFront]: { name: N; data: ReturnType<(typeof decodeFront)[N]> };
}[keyof typeof decodeFront];
