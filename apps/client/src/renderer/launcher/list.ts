// The Servers screen's list: the site's servers of every game with what each says now over UDP (its name, map, players and ping),
// and the pinned ones on top, those the site doesn't list now included. Pinned first, then by ping: servers that
// answered before those that didn't or haven't yet, then most people, then by name.
import type { ListedGame, ListedGameServer } from "@nostalgia/protocol";
import { GAMES, MODES } from "../../../../site/src/lib/servers";
import type { Probe } from "../../shared/api";

export type Mode = ListedGameServer["mode"];

export type ServerRow = {
  address: string;
  game: ListedGame;
  name: string;
  map: string;
  mode: Mode;
  players: number;
  bots: number;
  slots: number;
  country: string | null;
  /** The round trip of its answer, in milliseconds; null when it didn't answer, undefined before it was asked. */
  ping: number | null | undefined;
  pinned: boolean;
  /** The site lists it now. */
  listed: boolean;
  /** Players need its password. */
  locked: boolean;
};

/** What the list shows: every server, one game's, or one mode's. A game has its modes, so picking either drops the other. */
export type Shown = { game?: ListedGame; mode?: Mode };
export type RowFilter = Shown & { query: string };

const people = (row: ServerRow) => Math.max(0, row.players - row.bots);
/** Servers that answered come first, by ping; then those not asked yet, then those that didn't answer. */
const pingOrder = (row: ServerRow) => (typeof row.ping === "number" ? row.ping : row.ping === undefined ? 1e6 : 2e6);

export function serverRows(
  listed: readonly ListedGameServer[],
  probes: ReadonlyMap<string, Probe | null>,
  pins: readonly string[],
): ServerRow[] {
  const rows = new Map<string, ServerRow>();
  for (const server of listed) {
    const probe = probes.get(server.address);
    rows.set(server.address, {
      address: server.address,
      game: server.game,
      name: probe?.name || server.name,
      map: probe?.map || server.map,
      mode: server.mode,
      players: probe?.players ?? server.players,
      bots: probe?.bots ?? server.bots,
      slots: probe?.slots || server.slots,
      country: server.country,
      ping: probe === undefined ? undefined : (probe?.ping ?? null),
      pinned: pins.includes(server.address),
      listed: true,
      locked: server.locked === true || probe?.locked === true,
    });
  }
  for (const address of pins) {
    if (rows.has(address)) continue;
    const probe = probes.get(address);
    rows.set(address, {
      address,
      // Until it answers, a server nobody lists is taken for Counter-Strike's, as an address alone always was.
      game: probe?.game ?? "cs16",
      name: probe?.name || address,
      map: probe?.map ?? "",
      mode: "unknown",
      players: probe?.players ?? 0,
      bots: probe?.bots ?? 0,
      slots: probe?.slots ?? 0,
      country: null,
      ping: probe === undefined ? undefined : (probe?.ping ?? null),
      pinned: true,
      listed: false,
      locked: probe?.locked === true,
    });
  }
  return [...rows.values()].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      pingOrder(a) - pingOrder(b) ||
      people(b) - people(a) ||
      a.name.localeCompare(b.name) ||
      a.address.localeCompare(b.address),
  );
}

/** The rows the search and the picked game or mode let through, in their order. Pinned rows filter as the rest do. */
export function filterRows(rows: readonly ServerRow[], { query, game, mode }: RowFilter): ServerRow[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    if ((game && row.game !== game) || (mode && row.mode !== mode)) return false;
    const text = `${row.name} ${row.map} ${GAMES[row.game].name} ${MODES[row.mode]} ${row.address}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** The row `step` places from `address` in `rows`, for the arrow keys; the first row when `address` isn't there. */
export function stepRow(rows: readonly ServerRow[], address: string | undefined, step: number): string | undefined {
  const at = rows.findIndex((row) => row.address === address);
  if (at < 0) return rows[0]?.address;
  return rows[Math.min(rows.length - 1, Math.max(0, at + step))]?.address;
}
