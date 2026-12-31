// The characters a player may be in OpenArena: those the game has whole, with a face, a body and a plain skin
// (design/openarena-play.html). The select screen takes the colours of the one chosen. Pure.

export type Character = {
  /** The game's name for its model, and the name of its pictures. */
  id: string;
  name: string;
  /** Its column in the sheet of faces. */
  face: number;
  /** The page's colour, a light one for its controls, and the ink on the first. */
  colour: string;
  light: string;
  ink: string;
  /** Its height in its picture, against the tallest: a small one isn't blown up. */
  height: number;
};

const WHITE = "#fff";
const character = (
  id: string,
  name: string,
  face: number,
  colour: string,
  light: string,
  ink = WHITE,
  height = 1,
): Character => ({ id, name, face, colour, light, ink, height });

/** In the order of the select screen, two rows of seven. */
export const CHARACTERS = [
  character("liz", "Liz", 3, "#18a957", "#4be68c", "#04210f"),
  character("penguin", "Penguin", 8, "#ffb51f", "#ffc64a", "#251600"),
  character("gargoyle", "Gargoyle", 6, "#f0592b", "#ff9a6e", "#260a00", 0.87),
  character("merman", "Merman", 11, "#1f78e8", "#74b3ff"),
  character("skelebot", "Skelebot", 5, "#5a55e0", "#a9a6ff"),
  character("sarge", "Sarge", 1, "#0f9a8c", "#46dccb"),
  character("kyonshi", "Kyonshi", 2, "#d6a02c", "#f2c65c", "#1d1400"),
  character("assassin", "Assassin", 10, "#8d86a8", "#c9c2e8", "#14111f"),
  character("smarine", "S_Marine", 13, "#c2459b", "#ff92d8", WHITE, 0.95),
  character("sergei", "Sergei", 12, "#e07a1c", "#ffae5e", "#231000"),
  character("neko", "Neko", 14, "#1aa6cf", "#74dcf7", "#00202b"),
  character("major", "Major", 0, "#b23a48", "#ff8f9c"),
  character("beret", "Beret", 9, "#5f8f2e", "#b0e06f", "#0d1a00"),
  character("tony", "Tony", 4, "#86765f", "#d8c7ab"),
] as const satisfies readonly Character[];

/** The sheet of faces has this many columns; its first row is the plain skins. */
export const FACE_COLUMNS = 15;

const IDS = new Set(CHARACTERS.map(({ id }) => id));
export const isCharacter = (id: unknown): id is string => typeof id === "string" && IDS.has(id);

/** A character by its id. The setup only ever holds one of these. */
export const characterOf = (id: string): Character => CHARACTERS.find((one) => one.id === id) ?? CHARACTERS[0];
