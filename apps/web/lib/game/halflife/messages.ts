// Decodes the messages Half-Life's server sends in a form of its own; those it shares with Counter-Strike are in
// lib/game/match/messages. Pure, so every format is unit tested.
import type { MessageReader } from "../match/messages";

/** One kind of ammunition: the index the server counts it by, and the most a player carries. */
export type AmmoKind = { type: number; max: number };

const ammoKind = (r: MessageReader): AmmoKind | null => {
  const type = r.char();
  const max = r.byte();
  return type < 0 ? null : { type, max: max === 255 ? 0 : max };
};

export const decodeSuit = {
  /** Every weapon of the game, sent as a player joins. */
  WeaponList: (r: MessageReader) => ({
    name: r.string(),
    ammo: ammoKind(r),
    second: ammoKind(r),
    slot: r.char(),
    position: r.char(),
    id: r.char(),
  }),
  /** `state` is 0 for a weapon that isn't in hand; clip is -1 for one without a clip. No weapon at all is id 0 or -1. */
  CurWeapon: (r: MessageReader) => ({ state: r.byte(), id: r.char(), clip: r.char() }),
  /** The view's width in degrees; 0 is the usual. A weapon's zoom narrows it. */
  SetFOV: (r: MessageReader) => ({ fov: r.byte() }),
  AmmoX: (r: MessageReader) => ({ type: r.byte(), count: r.byte() }),
  AmmoPickup: (r: MessageReader) => ({ type: r.byte(), count: r.byte() }),
  WeapPickup: (r: MessageReader) => ({ id: r.byte() }),
  ItemPickup: (r: MessageReader) => ({ item: r.string() }),
  /** A number from a plugin, by its slot. */
  StatusValue: (r: MessageReader) => ({ index: r.byte(), value: r.short() }),
  Flashlight: (r: MessageReader) => ({ on: r.byte() !== 0, battery: r.byte() }),
  FlashBat: (r: MessageReader) => ({ battery: r.byte() }),
  /** The teams of a team match, in the server's order. */
  TeamNames: (r: MessageReader) => ({ names: Array.from({ length: r.byte() }, () => r.string()) }),
  /** A team is named by the player model it wears; "" for a spectator. */
  TeamInfo: (r: MessageReader) => ({ player: r.byte(), team: r.string() }),
  DeathMsg: (r: MessageReader) => ({ killer: r.byte(), victim: r.byte(), weapon: r.string() }),
  /** One string, name and all. */
  SayText: (r: MessageReader) => ({ sender: r.byte(), text: r.string() }),
} satisfies Record<string, (r: MessageReader) => unknown>;

export type SuitMessage = {
  [N in keyof typeof decodeSuit]: { name: N; data: ReturnType<(typeof decodeSuit)[N]> };
}[keyof typeof decodeSuit];
