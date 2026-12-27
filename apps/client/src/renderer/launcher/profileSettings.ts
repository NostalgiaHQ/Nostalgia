// A profile's settings window (the play page's setup window, with Done): what it shows for both games, and keeps until
// Done. A new profile opens in it as soon as it's made, as the play page opens one, so the player sets up its spray,
// crosshair, mouse and graphics before it plays.
import type { ProfileBook } from "../../../../web/lib/game/setup/profileBook";
import { draftPassword, type ProfileDraft } from "../../../../web/lib/game/setup/profileDraft";
import type { PlayerProfile } from "../../../../web/lib/game/setup/profiles";
import type { PlaySetup } from "../../../../web/lib/game/setup/setup";
import type { Quake3Setup } from "../../../../web/lib/quake3/setup";
import { keepQuake3, readQuake3 } from "../quake3/settings";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** A profile's settings window, with what it changed so far. */
export type Settings = { id: string; setup: PlaySetup; picture: string | null; quake3: Quake3Setup };

/** The settings window for the profile `id`, as the profile is kept; undefined when it's gone. */
export function openSettings(book: Pick<ProfileBook, "open">, local: Store, id: string): Settings | undefined {
  const open = book.open(id);
  return open && { id, setup: open.setup, picture: open.picture, quake3: readQuake3(local, id, open.setup.name) };
}

/** Keeps what the window has. */
export function keepSettings(book: Pick<ProfileBook, "save">, local: Store, settings: Settings): void {
  const { id, setup, picture, quake3 } = settings;
  book.save(id, { setup }, picture);
  keepQuake3(local, id, quake3);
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
  if (source) keepQuake3(local, made.id, source.quake3);
  return openSettings(book, local, made.id);
}
