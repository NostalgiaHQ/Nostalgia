// How many places a server has left, before anything of its game loads: a download of hundreds of megabytes is a long way
// to learn that there is none. Pure but for its clock, so it is unit tested.

/** Where the server is: its map, and how many play. */
export type Now = { map: string; players: number };

/** Bots leave one place free, so a server without any is full of people. */
export const isFull = ({ players }: Pick<Now, "players">, slots: number): boolean => slots > 0 && players >= slots;

/** As long as somebody who pressed Play waits for the server's answer. */
const SOON_MS = 1500;

/** The server as it is now, or null when it can't say soon: then the game's own answer has to do. */
export function lookSoon(look: () => Promise<Now | null>, ms = SOON_MS): Promise<Now | null> {
  let late: ReturnType<typeof setTimeout>;
  const waited = new Promise<null>((resolve) => (late = setTimeout(resolve, ms, null)));
  return Promise.race([look().catch(() => null), waited]).finally(() => clearTimeout(late));
}
