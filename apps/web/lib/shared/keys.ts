// Keys that mean the same over every game. Pure, so it is unit tested with the games' own keys (game/match/match.test.ts, shared/adminBar.test.ts).

/**
 * The key that opens the game's console: the one left of 1 on most keyboards, or whichever types ` or ~ in this
 * layout, as the engine may read either. The screen passes it to routeKey and barKey as "Backquote".
 */
export const isConsoleKey = (code: string, key: string): boolean => code === "Backquote" || key === "`" || key === "~";

/** 1–9 and 0 (as 10) from KeyboardEvent.code, so it works on any keyboard layout. */
export function digitOf(code: string): number | null {
  const m = code.match(/^(?:Digit|Numpad)(\d)$/);
  if (!m) return null;
  const n = Number(m[1]);
  return n === 0 ? 10 : n;
}
