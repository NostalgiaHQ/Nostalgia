// The maps in the player's packs, for a vote on another one: their files' names, and what the game calls them
// (scripts/<map>.arena). A host's server gives its players every pack it plays from, so it has these maps itself.
import type { PackReader } from "./packs";
import { tokens } from "./script";
import { plain } from "./text";

export interface MapName {
  /** As the server knows it: "oasis". */
  file: string;
  /** "Siwa Oasis". */
  title: string;
}

/** Nothing else can stand in an order to the server. */
const MAP = /^maps\/([\w-]{1,64})\.bsp$/;

/** A map's title out of its arena file, or empty where that has none. */
export function readTitle(script: string): string {
  const words = tokens(script);
  const at = words.findIndex((word) => word.toLowerCase() === "longname");
  return at < 0 ? "" : plain(words[at + 1] ?? "").trim();
}

/** By their titles. A map without one keeps its file's name. */
export async function openMaps(packs: PackReader): Promise<readonly MapName[]> {
  const files = packs.names().flatMap((name) => MAP.exec(name)?.[1] ?? []);
  const maps = await Promise.all(
    files.map(async (file) => ({ file, title: readTitle((await packs.text(`scripts/${file}.arena`)) ?? "") || file })),
  );
  return maps.toSorted((a, b) => a.title.localeCompare(b.title, "en"));
}
