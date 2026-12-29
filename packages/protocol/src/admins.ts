// The admins of a server, as its program and its players' pages agree on them: the roles, who may do what, the commands an
// admin's command bar sends, and the lines it gets back. In Counter-Strike and Half-Life the other side is the admin
// plugin (apps/server/native/plugins/nostalgia_admin.sma), whose rules (nostalgia_admin.inc) these mirror; in Quake III
// Arena it is Nostalgia Server itself. The bar offers only what these allow, and the other side still decides. Pure, so
// it is unit tested.

/** Asks the plugin for the lists (readListLine). */
export const LIST_COMMAND = "oa_list";

export type Role = "none" | "moderator" | "admin" | "owner";
/** In order, by the plugin's numbers (OA_NONE to OA_OWNER). */
export const ROLES: readonly Role[] = ["none", "moderator", "admin", "owner"];
export const roleOf = (n: number): Role => ROLES[n] ?? "none";
const rank = (role: Role) => ROLES.indexOf(role);

export type ListedPlayer = { userid: number; role: Role; bot: boolean };
/** `minutes` since the map last ran: 0 for the map now, null for never. */
export type ListedMap = { name: string; minutes: number | null };

export type AdminLists = {
  /** Whether the server runs bots (YaPB), which the bar can add and remove. */
  bots: boolean;
  map: string;
  /** By player index. */
  players: Readonly<Record<number, ListedPlayer>>;
  maps: readonly ListedMap[];
};

/** The lists as read so far, between "[oa] begin" and "[oa] end". */
export type ListDraft = AdminLists & { role: Role };
export type ListRead = { draft: ListDraft | null; done: ListDraft | null };

const PREFIX = "[oa] ";
/** The longest line of a list: Quake III Arena's server drops a console line past 255 characters. */
const LINE_MAX = 180;
const MAP_NAME = /^[\w.+-]{1,31}$/;
const count = (word: string | undefined) => (word !== undefined && /^-?\d+$/.test(word) ? Number(word) : null);

/**
 * One console line into the lists being read: `done` holds them once "[oa] end" comes. Null when the line isn't the
 * plugin's. Lines before a "begin" are dropped: they answer an ask from before this page started reading.
 */
export function readListLine(draft: ListDraft | null, line: string): ListRead | null {
  if (!line.startsWith(PREFIX)) return null;
  const [kind, ...words] = line.slice(PREFIX.length).split(" ").filter(Boolean);
  switch (kind) {
    case "begin": {
      const [role, bots, map] = words;
      return {
        draft: { role: roleOf(count(role) ?? 0), bots: bots === "1", map: map ?? "", players: {}, maps: [] },
        done: null,
      };
    }
    case "p": {
      if (!draft) return { draft, done: null };
      const players = { ...draft.players };
      for (const word of words) {
        const [index, userid, role, bot] = word.split(":").map(count);
        if (index == null || userid == null || index < 1 || index > 32) continue;
        players[index] = { userid, role: roleOf(role ?? 0), bot: bot === 1 };
      }
      return { draft: { ...draft, players }, done: null };
    }
    case "m": {
      if (!draft) return { draft, done: null };
      const maps = [...draft.maps];
      for (const word of words) {
        const colon = word.lastIndexOf(":");
        const minutes = count(word.slice(colon + 1));
        const name = word.slice(0, colon);
        // A map's name goes into a console command (adminCommand.map): anything but a plain name is dropped.
        if (!MAP_NAME.test(name) || minutes === null) continue;
        maps.push({ name, minutes: minutes < 0 ? null : minutes });
      }
      return { draft: { ...draft, maps }, done: null };
    }
    case "end":
      return { draft: null, done: draft };
    default:
      // Another of the plugin's lines: still kept out of the console.
      return { draft, done: null };
  }
}

/** The lines `readListLine` reads, for a server that writes them itself. */
export function listLines({ role, bots, map, players, maps }: ListDraft): string[] {
  const lines = [`${PREFIX}begin ${rank(role)} ${bots ? 1 : 0} ${map}`];
  const pack = (kind: string, words: readonly string[]) => {
    let line = PREFIX + kind;
    for (const word of words) {
      if (line.length + 1 + word.length > LINE_MAX) {
        lines.push(line);
        line = PREFIX + kind;
      }
      line += ` ${word}`;
    }
    if (words.length) lines.push(line);
  };
  pack(
    "p",
    Object.entries(players).map(([index, p]) => `${index}:${p.userid}:${rank(p.role)}:${p.bot ? 1 : 0}`),
  );
  pack(
    "m",
    maps.map(({ name, minutes }) => `${name}:${minutes ?? -1}`),
  );
  return [...lines, `${PREFIX}end`];
}

/** Tells a page its player's role, where no plugin's slot does. */
export const roleLine = (role: Role): string => `${PREFIX}role ${rank(role)}`;
/** The role in such a line, or null in any other. */
export function roleIn(line: string): Role | null {
  const role = line.startsWith(`${PREFIX}role `) ? count(line.slice(PREFIX.length + 5)) : null;
  return role === null ? null : roleOf(role);
}

/** What an admin can do, each with the least role that may (oa_needs). */
export type AdminAction =
  | "slap"
  | "slay"
  | "team"
  | "kick"
  | "ban"
  | "vote"
  | "map"
  | "restart"
  | "newgame"
  | "bots"
  | "grant"
  | "revoke";
const NEEDS: Record<AdminAction, Role> = {
  slap: "moderator",
  slay: "moderator",
  team: "moderator",
  kick: "moderator",
  ban: "moderator",
  vote: "moderator",
  map: "admin",
  restart: "admin",
  newgame: "admin",
  bots: "admin",
  grant: "admin",
  revoke: "owner",
};

/**
 * Whether `actor` may do `action` to a player of role `target` ("none" for actions on no one, oa_may). No one acts on
 * another admin, except the owner taking an admin's or a moderator's role away.
 */
export function may(actor: Role, action: AdminAction, target: Role = "none"): boolean {
  if (rank(actor) < rank(NEEDS[action])) return false;
  if (action === "revoke") return target !== "none" && target !== "owner";
  return target === "none";
}

/** Whether `actor` may give `role` (oa_may_grant): the owner gives admin or moderator, an admin only moderator. */
export function mayGrant(actor: Role, role: Role): boolean {
  if (role === "none" || role === "owner") return false;
  return may(actor, "grant") && (actor === "owner" || rank(role) < rank(actor));
}

/** The most maps on a map vote (OA_VOTE_MAPS). */
export const VOTE_MAPS = 5;

/** A moderator's longest ban, in minutes (OA_MODERATOR_BAN). */
export const MODERATOR_BAN = 1440;

/** The ban lengths the bar offers, 0 for until lifted. */
export const BAN_LENGTHS: readonly { minutes: number; label: string }[] = [
  { minutes: 30, label: "30 minutes" },
  { minutes: 1440, label: "A day" },
  { minutes: 10080, label: "A week" },
  { minutes: 0, label: "Until I lift it" },
];

/** The lengths `actor` may ban for (oa_ban_allowed): a moderator up to a day, and not until lifted. */
export const banLengths = (actor: Role): typeof BAN_LENGTHS =>
  rank(actor) >= rank("admin") ? BAN_LENGTHS : BAN_LENGTHS.filter((b) => b.minutes > 0 && b.minutes <= MODERATOR_BAN);

/** The plugin's console commands, by what they do. Player commands take the player's user ID. */
export const adminCommand = {
  slap: (userid: number) => `oa_slap ${userid}`,
  slay: (userid: number) => `oa_slay ${userid}`,
  team: (userid: number, team: string) => `oa_team ${userid} ${team}`,
  kick: (userid: number) => `oa_kick ${userid}`,
  ban: (userid: number, minutes: number) => `oa_ban ${userid} ${minutes}`,
  grant: (userid: number, role: Role) => `oa_grant ${userid} ${role}`,
  revoke: (userid: number) => `oa_revoke ${userid}`,
  map: (map: string) => `oa_map ${map}`,
  /** The vote tops itself up with the maps played least lately. */
  vote: (maps: readonly string[]) => ["oa_vote", ...maps].join(" "),
  restart: () => "oa_restart",
  newGame: () => "oa_newgame",
  bots: (what: "add" | "remove" | "kick") => `oa_bots ${what}`,
  /** Joins the admins with an invite code; the code is kept to its letters, digits and dashes. */
  redeem: (code: string) => `admin ${code.replace(/[^A-Za-z0-9-]/g, "")}`,
} as const;
