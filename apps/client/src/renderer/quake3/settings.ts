// A profile's Quake III Arena settings, kept beside the profiles (lib/game/setup/profileStore) in the app's storage. The
// player's name is the profile's own, as the game can write it.
import { guestNick } from "@nostalgia/protocol";
import { gameName, keepSetup, type Quake3Setup, readSetup } from "../../../../web/lib/quake3/setup";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PREFIX = "nostalgia.client.quake3.";
const keyOf = (profile: string) => PREFIX + profile;

/** The settings of the profile `id`, playing as `name`. A name with no letter the game can draw becomes a guest's. */
export function readQuake3(store: Store | null, id: string, name: string, random = Math.random): Quake3Setup {
  const kept = readSetup(store && { getItem: () => store.getItem(keyOf(id)) }, random);
  return { ...kept, name: gameName(name) ?? guestNick(random) };
}

export function keepQuake3(store: Store | null, id: string, setup: Quake3Setup): void {
  keepSetup(store && { setItem: (_, text) => store.setItem(keyOf(id), text) }, setup);
}

/** Forgets them, with their profile. */
export const forgetQuake3 = (store: Store | null, id: string): void => store?.removeItem(keyOf(id));
