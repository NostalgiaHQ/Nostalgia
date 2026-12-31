// Letters of a map's texts that didn't come through. The game's files are from before UTF-8, and the engine hands their
// texts to the page as if they were in it: of "Würzburg" comes "W\uFFFDrzburg". The same words stand in the map's files in
// the player's own packs, so each such word is looked for there.
import type { PackReader } from "./packs";

const UNKNOWN = "\uFFFD";
/** As it stands in JSON: a word ends at a space, a quote and a backslash. */
const DAMAGED = /[^\s"\\]*\uFFFD[^\s"\\]*/g;

const literally = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** `json` with its damaged words as `script` has them. One that isn't there stays as it is. */
export const restored = (json: string, script: string): string =>
  json.replace(DAMAGED, (word) => {
    const same = new RegExp(word.split(UNKNOWN).map(literally).join("[^\\x00-\\x7f]"));
    return same.exec(script)?.[0] ?? word;
  });

/** onMap's text with all its letters, or null: none is missing, or the packs don't have them. */
export async function restoreMap(json: string, map: string, packs: Pick<PackReader, "text">): Promise<string | null> {
  if (!json.includes(UNKNOWN)) return null;
  const files = await Promise.all([packs.text(`scripts/${map}.arena`), packs.text(`maps/${map}.objdata`)]);
  const made = restored(json, files.join("\n"));
  return made === json ? null : made;
}
