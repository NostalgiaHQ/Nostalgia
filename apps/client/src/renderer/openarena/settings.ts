// A profile's OpenArena settings, the character among them, kept beside the profiles (lib/game/setup/profileStore) in the
// app's storage. The player's name is the profile's own, as the game can write it.
import { guestNick } from "@nostalgia/protocol";
import { keepSetup, type OpenArenaSetup, readSetup } from "../../../../web/lib/openarena/setup";
import { gameName } from "../../../../web/lib/quake3/setup";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PREFIX = "nostalgia.client.openarena.";
const keyOf = (profile: string) => PREFIX + profile;

/**
 * The settings of the profile `id`, playing as `name`. A name with no letter the game can draw becomes a guest's. A new
 * profile gets one of the characters by chance, which is kept here so that it stays theirs.
 */
export function readOpenArena(store: Store | null, id: string, name: string, random = Math.random): OpenArenaSetup {
  const kept = readSetup(store && { getItem: () => store.getItem(keyOf(id)) }, random);
  if (store && store.getItem(keyOf(id)) === null) keepOpenArena(store, id, kept);
  return { ...kept, name: gameName(name) ?? guestNick(random) };
}

export function keepOpenArena(store: Store | null, id: string, setup: OpenArenaSetup): void {
  keepSetup(store && { setItem: (_, text) => store.setItem(keyOf(id), text) }, setup);
}

/** Forgets them, with their profile. */
export const forgetOpenArena = (store: Store | null, id: string): void => store?.removeItem(keyOf(id));
