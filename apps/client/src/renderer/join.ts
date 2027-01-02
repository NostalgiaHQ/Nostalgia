// A join, handed from the launcher (index.html) to the game's page (game.html, or the own page of a game that connects by itself) in the
// window's session storage: which server, how the page reaches it and its files, who's playing and what the list said about the server. The engine starts once a page,
// so each join is a page of its own; a reload of that page joins again from the same ticket. A match that ends on its
// own leaves why for the launcher, as the play page does for its list (apps/play back.ts).
import {
  siteMods,
  ListedDodMode,
  ListedEtMode,
  type ListedGameServer,
  ListedHldmMode,
  ListedMode,
  ListedOpenArenaMode,
  ListedQuake3Mode,
  MODS,
} from "@nostalgia/protocol";
import { JOINS } from "@nostalgia/protocol/joins";
import * as z from "zod";
import type { ClientApi, Prepared, SyncProgress } from "../shared/api";
import { WEBSITE } from "@nostalgia/protocol/website";

export const JOIN_KEY = "nostalgia.client.join";
export const LEFT_KEY = "nostalgia.client.left";
export const LINK_KEY = "nostalgia.client.link";

const ticketOf = <M extends z.ZodType>(mode: M) => ({
  address: z.string().max(300),
  profile: z.string().min(1).max(100),
  server: z.object({
    name: z.string().max(200),
    map: z.string().max(100),
    players: z.number().int().min(0),
    slots: z.number().int().min(0),
    mode: mode.optional(),
    region: z.string().max(100).nullable(),
  }),
  /** Players need the server's password. What the player typed isn't here (serverPassword.ts). */
  locked: z.boolean().optional(),
});
/** What the page of the games Xash3D runs needs besides. */
const goldSrc = {
  contentBase: z.string().regex(/^content\/[\w.-]+\/$/),
  /** The profile's password, for a profile that asks for it each time. */
  password: z.string().max(200).optional(),
  /** The site lists the server, so its web play opens it too (the Esc menu's invite link). */
  listed: z.boolean().optional(),
};
const Cs16Ticket = z.object({ game: z.literal("cs16"), ...ticketOf(ListedMode), ...goldSrc });
const HldmTicket = z.object({ game: z.literal("hldm"), ...ticketOf(ListedHldmMode), ...goldSrc });
const DodTicket = z.object({ game: z.literal("dod"), ...ticketOf(ListedDodMode), ...goldSrc });
/** What a page that connects by itself needs besides. */
const direct = {
  /** Where the server's host takes the page's connection, and the certificates it may have. */
  base: z.string().regex(/^https:\/\/[\d.]+:\d{4,5}\/servers\/\d{4,5}\/$/),
  fingerprints: z.array(z.string().regex(/^[a-f0-9]{64}$/)).min(1),
};
const Quake3Ticket = z.object({ game: z.literal("quake3"), ...ticketOf(ListedQuake3Mode), ...direct });
const EtTicket = z.object({ game: z.literal("et"), ...ticketOf(ListedEtMode), ...direct });
const OpenArenaTicket = z.object({ game: z.literal("openarena"), ...ticketOf(ListedOpenArenaMode), ...direct });
const Ticket = z.discriminatedUnion("game", [
  Cs16Ticket,
  HldmTicket,
  DodTicket,
  Quake3Ticket,
  EtTicket,
  OpenArenaTicket,
]);
export type JoinTicket = z.infer<typeof Ticket>;
export type GoldSrcTicket = z.infer<typeof Cs16Ticket> | z.infer<typeof HldmTicket> | z.infer<typeof DodTicket>;
export type Quake3Ticket = z.infer<typeof Quake3Ticket>;
export type EtTicket = z.infer<typeof EtTicket>;
export type OpenArenaTicket = z.infer<typeof OpenArenaTicket>;

type Session = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function writeTicket(storage: Session, ticket: JoinTicket): void {
  storage.setItem(JOIN_KEY, JSON.stringify(ticket));
}

/** The ticket the launcher left for `game`'s page, or undefined for none, or one that isn't such a ticket. */
export function readTicket<G extends JoinTicket["game"]>(
  storage: Session | null,
  game: G,
): Extract<JoinTicket, { game: G }> | undefined {
  try {
    const { data } = Ticket.safeParse(JSON.parse(storage?.getItem(JOIN_KEY) ?? "null"));
    return data?.game === game ? (data as Extract<JoinTicket, { game: G }>) : undefined;
  } catch {
    return undefined;
  }
}

/** The ticket for the page the games Xash3D runs share. */
export const readGoldSrcTicket = (storage: Session | null): GoldSrcTicket | undefined =>
  siteMods.map((mod) => readTicket(storage, MODS[mod].game)).find((ticket) => ticket !== undefined);

/** Why the last match ended, on which server. */
export type LeftNote = { server: string; reason: string };

export function leaveNote(storage: Session | null, note: LeftNote): void {
  try {
    storage?.setItem(LEFT_KEY, JSON.stringify(note));
  } catch {
    // The launcher just doesn't say.
  }
}

/** The note the last match left, once: the launcher's toast says it, and it's gone. */
export function takeNote(storage: Session | null): LeftNote | undefined {
  try {
    const text = storage?.getItem(LEFT_KEY);
    storage?.removeItem(LEFT_KEY);
    const note = JSON.parse(text ?? "null") as Partial<LeftNote> | null;
    return typeof note?.server === "string" && typeof note.reason === "string"
      ? { server: note.server, reason: note.reason }
      : undefined;
  } catch {
    return undefined;
  }
}

const ADDRESS = /^[a-z0-9.-]{1,253}:\d{1,5}$/i;

/** A nostalgia:// link's server, which the game page took mid-match and hands back to the launcher to join. */
export function passLink(storage: Session | null, address: string): void {
  try {
    storage?.setItem(LINK_KEY, address);
  } catch {
    // The launcher opens on its list instead.
  }
}

/** The server a match handed back, once. */
export function takePassedLink(storage: Session | null): string | undefined {
  try {
    const address = storage?.getItem(LINK_KEY);
    storage?.removeItem(LINK_KEY);
    return address && ADDRESS.test(address) ? address : undefined;
  } catch {
    return undefined;
  }
}

export type JoinRequest = {
  /** The address as the list or a nostalgia:// link gave it. */
  address: string;
  profile: string;
  password?: string;
  /** What the site's list says about the server, when it's listed: its name, mode and country. */
  listed?: { name: string; country: string | null; mode: ListedGameServer["mode"] };
  /** The list or the server says players need its password. */
  locked?: boolean;
};

/**
 * Gets the server ready (src/main/host.ts), then leaves the ticket for its game's page. Resolves with what the preparing found, for the launcher to say before it opens the game page.
 */
export async function prepareJoin(
  api: Pick<ClientApi, "game">,
  storage: Session,
  request: JoinRequest,
  onProgress?: (progress: SyncProgress) => void,
): Promise<Prepared> {
  const stop = onProgress ? api.game.onPrepare(onProgress) : () => {};
  try {
    const prepared = await api.game.prepare(request.address);
    const { address, probe } = prepared;
    const { listed, profile, password } = request;
    const locked = request.locked || probe?.locked || undefined;
    const server = {
      name: probe?.name || listed?.name || address,
      map: probe?.map ?? "",
      players: probe?.players ?? 0,
      slots: probe?.slots ?? 0,
      region: listed?.country ?? null,
    };
    // A mode of the other game would mean the list and the server disagree: the page then goes without.
    if ("base" in prepared) {
      const { game, base, fingerprints } = prepared;
      const ticket = { address, profile, locked, base, fingerprints };
      if (game === "quake3")
        writeTicket(storage, {
          ...ticket,
          game,
          server: { ...server, mode: ListedQuake3Mode.safeParse(listed?.mode).data },
        });
      else if (game === "et")
        writeTicket(storage, {
          ...ticket,
          game,
          server: { ...server, mode: ListedEtMode.safeParse(listed?.mode).data },
        });
      else
        writeTicket(storage, {
          ...ticket,
          game,
          server: { ...server, mode: ListedOpenArenaMode.safeParse(listed?.mode).data },
        });
    } else {
      const ticket = {
        address,
        profile,
        locked,
        password,
        listed: listed !== undefined,
        contentBase: prepared.contentBase,
      };
      const { game } = prepared;
      if (game === "cs16")
        writeTicket(storage, { ...ticket, game, server: { ...server, mode: ListedMode.safeParse(listed?.mode).data } });
      else if (game === "hldm")
        writeTicket(storage, {
          ...ticket,
          game,
          server: { ...server, mode: ListedHldmMode.safeParse(listed?.mode).data },
        });
      else
        writeTicket(storage, {
          ...ticket,
          game,
          server: { ...server, mode: ListedDodMode.safeParse(listed?.mode).data },
        });
    }
    return prepared;
  } finally {
    stop();
  }
}

/** The site's web play, which opens any server the site lists: `?server=<ip>:<port>`. */
export const WEB_PLAY = `${WEBSITE}/play/`;

/**
 * The link the Esc menu's Copy invite link copies: the site's web play for a server the site lists, which anyone
 * can open in a browser; otherwise a nostalgia:// link, which opens the server in this app.
 */
export function inviteLink({
  game,
  address,
  listed,
}: Pick<JoinTicket, "game" | "address"> & Pick<GoldSrcTicket, "listed">): string {
  const { page, direct } = JOINS[game];
  // A server whose page connects by itself is only ever joined from the list.
  return direct || listed ? `${WEB_PLAY}${page}?server=${address}` : `nostalgia://${address}`;
}
