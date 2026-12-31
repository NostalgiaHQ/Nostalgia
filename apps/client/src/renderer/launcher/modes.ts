// The game modes as the launcher shows them: their names, their pictures (Nostalgia Server's own), and the picture behind
// a picked server.
import {
  DOD_MODES,
  ET_MODES,
  GAME_MODES,
  HLDM_MODES,
  type ListedGame,
  OPENARENA_MODES,
  QUAKE3_MODES,
} from "@nostalgia/protocol";
import { mapPicture } from "@nostalgia/protocol/maps";
import { artOf, MODE_TILES } from "../../../../site/src/lib/games";
import { MODES } from "../../../../site/src/lib/servers";
import { ART, PICTURES } from "../pictures";
import type { Mode, ServerRow, Shown } from "./list";

/** Each game with its modes, in the dock's order. */
export const GAME_DOCK: readonly { game: ListedGame; name: string; modes: readonly Mode[] }[] = [
  { game: "cs16", name: "Counter-Strike", modes: GAME_MODES },
  { game: "quake3", name: "Quake III", modes: QUAKE3_MODES },
  { game: "hldm", name: "Half-Life", modes: HLDM_MODES },
  { game: "dod", name: "Day of Defeat", modes: DOD_MODES },
  { game: "et", name: "Enemy Territory", modes: ET_MODES },
  { game: "openarena", name: "OpenArena", modes: OPENARENA_MODES },
];

/** What the list shows once `game` is pressed, or `mode` of it: pressing the mode that shows goes back to all of its game's. */
export const press = (shown: Shown, game: ListedGame, mode?: Mode): Shown =>
  mode && shown.mode !== mode ? { game, mode } : { game };

const tileOf = (mode: Mode) => MODE_TILES.find((tile) => tile.mode === mode);
const small = (art: string) => `${ART}/small/${art}.webp`;

export const modeName = (mode: Mode): string => tileOf(mode)?.name ?? MODES[mode];

/** A mode's small square picture, or null for one that isn't painted: its box then shows the mode's own colours. */
export function modeThumb(mode: Mode): string | null {
  const art = tileOf(mode)?.art;
  return art ? small(art) : null;
}

/** A row's small picture: its mode's, or for a server that names no mode its game's first. */
export const rowThumb = (row: Pick<ServerRow, "game" | "mode">): string | null =>
  row.mode === "unknown" ? small(artOf(row)) : modeThumb(row.mode);

/** The picture for pages about no one server. */
export const HOME_PICTURE = `${ART}/home.webp`;

/**
 * The pictures that may fill the window for a picked server, best first: its map's, which only Counter-Strike's have, then
 * its mode's. None for a mode without a picture.
 */
export function scenePictures({ game, mode, map }: Pick<ServerRow, "game" | "mode" | "map">): string[] {
  const own = game === "cs16" ? mapPicture(map, "backdrop", PICTURES)?.src : undefined;
  const art = mode === "unknown" ? artOf({ game, mode }) : tileOf(mode)?.art;
  return [own, art && `${ART}/${art}.webp`].filter((src) => src !== undefined);
}
