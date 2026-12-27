// The game modes as the launcher shows them: their names, their pictures (Nostalgia Server's own), and the picture behind
// a picked server.
import { GAME_MODES, HLDM_MODES, type ListedGame, QUAKE3_MODES } from "@nostalgia/protocol";
import { mapPicture } from "@nostalgia/protocol/maps";
import { artOf, MODE_TILES } from "../../../../site/src/lib/games";
import { MODES } from "../../../../site/src/lib/servers";
import { ART, PICTURES } from "../pictures";
import type { Mode, ServerRow } from "./list";

/** Each game's modes, in the dock's order. */
export const GAME_DOCK: readonly { game: ListedGame; modes: readonly Mode[] }[] = [
  { game: "cs16", modes: GAME_MODES },
  { game: "quake3", modes: QUAKE3_MODES },
  { game: "hldm", modes: HLDM_MODES },
];

/** The site's tile for a mode with a picture of its own: Half-Life's shows the picture for no one mode. */
const tileOf = (mode: Mode) => MODE_TILES.find((tile) => tile.mode === mode && tile.art !== "home");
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
