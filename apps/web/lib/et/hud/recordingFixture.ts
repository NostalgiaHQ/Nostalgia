// A real match for tests: what our engine told the page in 53 seconds of one, hook by hook. It holds the game's own
// texts, so it is not in the repository; tests that need it are passed over where it isn't. Record one with a page that
// writes each hook as a line: `[ms, "hud" | "marks" | "event" | "config" | "command" | "map", …what the hook got]`.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { HudEars } from "../session";

const FILE = join(".cache", "enemy-territory", "out", "hud-recording.jsonl");

/** Beside this checkout, or beside the one a worktree belongs to. */
function find(): string | null {
  for (let folder = dirname(fileURLToPath(import.meta.url)); ; folder = dirname(folder)) {
    if (existsSync(join(folder, FILE))) return join(folder, FILE);
    if (folder === dirname(folder)) return null;
  }
}

type Entry = readonly [ms: number, hook: string, ...rest: unknown[]];
export type Recording = readonly Entry[];

export function openRecording(): Recording | null {
  const file = find();
  if (!file) return null;
  const [, ...lines] = readFileSync(file, "utf8").trim().split("\n");
  return lines.map((line) => JSON.parse(line) as Entry);
}

/** Tells the hooks what the engine told from `from` up to `until`, in the recording's milliseconds. */
export function play(recording: Recording, hooks: HudEars, until = Infinity, from = -Infinity): void {
  for (const [ms, hook, ...rest] of recording) {
    if (ms < from) continue;
    if (ms >= until) return;
    if (hook === "hud") hooks.onHud(rest[0] as Int32Array);
    else if (hook === "marks") hooks.onMarks(rest[0] as Int32Array);
    else if (hook === "event") hooks.onEvent(...(rest as Parameters<HudEars["onEvent"]>));
    else if (hook === "config") hooks.onConfig(rest[0] as number, rest[1] as string);
    else if (hook === "command") hooks.onServerCommand(rest[0] as string);
    else if (hook === "map") hooks.onMap(JSON.stringify(rest[0]));
  }
}
