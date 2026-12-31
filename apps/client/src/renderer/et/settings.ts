// A profile's Enemy Territory settings, kept beside the profiles (lib/game/setup/profileStore) in the app's storage. The
// player's name is the profile's own, as the game can write it.
import { guestNick } from "@nostalgia/protocol";
import { type EtSetup, gameName, keepSetup, readSetup } from "../../../../web/lib/et/setup";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PREFIX = "nostalgia.client.et.";
const keyOf = (profile: string) => PREFIX + profile;

/** The settings of the profile `id`, playing as `name`. A name with no letter the game can draw becomes a guest's. */
export function readEt(store: Store | null, id: string, name: string, random = Math.random): EtSetup {
  const kept = readSetup(store && { getItem: () => store.getItem(keyOf(id)) }, random);
  return { ...kept, name: gameName(name) ?? guestNick(random) };
}

export function keepEt(store: Store | null, id: string, setup: EtSetup): void {
  keepSetup(store && { setItem: (_, text) => store.setItem(keyOf(id), text) }, setup);
}

/** Forgets them, with their profile. */
export const forgetEt = (store: Store | null, id: string): void => store?.removeItem(keyOf(id));
