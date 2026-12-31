// The texts of a map's objectives, from the file the game has beside the map (maps/<map>.objdata). The engine tells the
// same of the map it plays (onMap); this reads those of any map in the player's packs, before a match or for the next.
import type { Side } from "./classes";
import type { PackReader } from "./packs";
import { NEW_LINE, tokens } from "./script";
import { linesOf } from "./text";

export interface Briefing {
  task: Readonly<Record<Side | "watch", string>>;
  /** From the first on; each a list of lines, of which the first says how much it counts. */
  objectives: readonly Readonly<Record<Side, readonly string[]>>[];
}

const WHOSE: Readonly<Record<string, Side | "watch">> = { axis: "axis", allied: "allies", neutral: "watch" };
const OBJECTIVE = /^wm_objective_(axis|allied)_desc$/i;

export function readBriefing(script: string): Briefing {
  const task: Record<Side | "watch", string> = { axis: "", allies: "", watch: "" };
  const lists: Record<Side, string[][]> = { axis: [], allies: [] };
  let line: string[] = [];
  const take = () => {
    const [command = "", key = "", text = ""] = line;
    line = [];
    const whose = WHOSE[key.toLowerCase()];
    if (command.toLowerCase() === "wm_mapdescription" && whose) task[whose] = linesOf(text).join(" ");
    const side = WHOSE[OBJECTIVE.exec(command)?.[1]?.toLowerCase() ?? ""];
    const number = Number(key);
    if (side && side !== "watch" && number >= 1 && number <= 32) lists[side][number - 1] = linesOf(text);
  };
  for (const token of [...tokens(script), NEW_LINE]) {
    if (token === NEW_LINE) take();
    else line.push(token);
  }
  return {
    task,
    objectives: Array.from({ length: Math.max(lists.axis.length, lists.allies.length) }, (_, i) => ({
      axis: lists.axis[i] ?? [],
      allies: lists.allies[i] ?? [],
    })),
  };
}

/** Null for a name that could be no map's, and where no pack has the file. */
export async function openBriefing(packs: PackReader, map: string): Promise<Briefing | null> {
  if (!/^[\w-]{1,64}$/.test(map)) return null;
  const script = await packs.text(`maps/${map}.objdata`);
  return script === null ? null : readBriefing(script);
}
