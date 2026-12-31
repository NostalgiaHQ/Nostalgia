// The chat's lines. The client hands each over whole and in the game's own words (tools/goldsrc-client's saytext.cpp):
// what players say, calls on the voice menus, hand signals, taken flags and the server's lines. Pure.
import type { TeamName } from "../match/messages";
import { type ChatDraft, chatSpans, type ChatTag } from "../match/chat";
import type { SaidLine } from "./client";

/** What the game writes before a name, by its first letters. */
const TAGS: readonly (readonly [string, ChatTag])[] = [
  ["dead", "dead"],
  ["team", "team"],
  ["voice", "radio"],
  ["signal", "radio"],
  ["hand", "radio"],
  ["spec", "spec"],
];
const tagOf = (word: string): ChatTag | undefined =>
  TAGS.find(([start]) => word.trim().toLowerCase().startsWith(start))?.[1];

/** A line for the chat; null for one with nothing to show. */
export function saidDraft(
  { player, text }: SaidLine,
  nameOf: (player: number) => string | undefined,
  teamOf: (player: number) => TeamName | undefined,
): ChatDraft | null {
  const line = chatSpans(text)
    .map((span) => span.text)
    .join("")
    .trim();
  if (!line) return null;
  const name = player > 0 ? nameOf(player) : undefined;
  const at = name ? line.indexOf(`${name}:`) : -1;
  // Only marks in brackets may stand before the name: "(DEAD)(TEAM) ".
  const marks = at < 0 ? null : /^(?:\*?\s*\([^()]*\)\s*)*\*?\s*$/.test(line.slice(0, at)) ? line.slice(0, at) : null;
  if (!name || marks === null)
    return { sender: 0, name: "", team: null, tags: [], spans: [{ text: line, tone: "plain" }] };
  const words = line.slice(at + name.length + 1).trim();
  if (!words) return null;
  const tags = [...marks.matchAll(/\(([^()]*)\)/g)].flatMap(([, word]) => tagOf(word!) ?? []);
  return { sender: player, name, team: teamOf(player) ?? null, tags, spans: [{ text: words, tone: "plain" }] };
}
