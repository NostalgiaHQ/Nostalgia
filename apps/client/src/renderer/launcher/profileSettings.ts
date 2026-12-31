// A profile's settings window (the play page's setup window, with Done): what it shows for each game, and keeps until
// Done. A new profile opens in it as soon as it's made, as the play page opens one, so the player sets up its spray,
// crosshair, mouse and graphics before it plays.
import type { ProfileBook } from "../../../../web/lib/game/setup/profileBook";
import { draftPassword, type ProfileDraft } from "../../../../web/lib/game/setup/profileDraft";
import type { PlayerProfile } from "../../../../web/lib/game/setup/profiles";
import type { PlaySetup } from "../../../../web/lib/game/setup/setup";
import type { EtSetup } from "../../../../web/lib/et/setup";
import type { OpenArenaSetup } from "../../../../web/lib/openarena/setup";
import type { Quake3Setup } from "../../../../web/lib/quake3/setup";
import { forgetEt, keepEt, readEt } from "../et/settings";
import { forgetOpenArena, keepOpenArena, readOpenArena } from "../openarena/settings";
import { forgetQuake3, keepQuake3, readQuake3 } from "../quake3/settings";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** A profile's settings of the games that have their own, apart from its setup for the games Xash3D runs. */
type OwnSettings = { quake3: Quake3Setup; et: EtSetup; openarena: OpenArenaSetup };

const readOwn = (local: Store, id: string, name: string): OwnSettings => ({
  quake3: readQuake3(local, id, name),
  et: readEt(local, id, name),
  openarena: readOpenArena(local, id, name),
});
function keepOwn(local: Store, id: string, { quake3, et, openarena }: OwnSettings): void {
  keepQuake3(local, id, quake3);
  keepEt(local, id, et);
  keepOpenArena(local, id, openarena);
}
/** Forgets a removed profile's. */
export function forgetOwn(local: Store, id: string): void {
  forgetQuake3(local, id);
  forgetEt(local, id);
  forgetOpenArena(local, id);
}

/** A profile's settings window, with what it changed so far. */
export type Settings = { id: string; setup: PlaySetup; picture: string | null } & OwnSettings;

/** The settings window for the profile `id`, as the profile is kept; undefined when it's gone. */
export function openSettings(book: Pick<ProfileBook, "open">, local: Store, id: string): Settings | undefined {
  const open = book.open(id);
  return open && { id, setup: open.setup, picture: open.picture, ...readOwn(local, id, open.setup.name) };
}

/** Keeps what the window has. */
export function keepSettings(book: Pick<ProfileBook, "save">, local: Store, settings: Settings): void {
  const { id, setup, picture } = settings;
  book.save(id, { setup }, picture);
  keepOwn(local, id, settings);
}

/**
 * Makes the profile the editor drafted, with `copyFrom`'s settings and spray when the draft asks to copy them, and
 * opens its settings window. Undefined when it couldn't be kept (the most profiles, or a full storage).
 */
export function makeProfile(
  book: Pick<ProfileBook, "add" | "open">,
  local: Store,
  draft: ProfileDraft,
  copyFrom: PlayerProfile | undefined,
): Settings | undefined {
  const source = draft.copy && copyFrom ? openSettings(book, local, copyFrom.id) : undefined;
  const made = book.add({
    name: draft.name.trim(),
    avatar: draft.avatar,
    password: draftPassword(draft),
    setup: source?.setup,
    picture: source?.setup.spray.kind === "picture" ? source.picture : null,
  });
  if (!made) return undefined;
  if (source) keepOwn(local, made.id, source);
  return openSettings(book, local, made.id);
}
