// The server's admins as an id Tech 3 game's page sees them: the player's role and the lists for their command bar, from
// the lines Nostalgia Server sends through the game (apps/server/src/games/idtech3/desk.ts). Pure, so it is unit tested.
import { type ListDraft, readListLine, roleIn } from "@nostalgia/protocol/admins";
import type { Admin } from "../game/match/admin";

/** `draft` is a list that is still coming. */
export type AdminSeen = Admin & { draft: ListDraft | null };
export const NO_ADMIN: AdminSeen = { role: "none", lists: null, draft: null };

export function withAdminLine(admin: AdminSeen, line: string): AdminSeen {
  const role = roleIn(line);
  if (role !== null) return role === "none" ? NO_ADMIN : { ...admin, role };
  const read = readListLine(admin.draft, line);
  if (!read) return admin;
  const { draft, done } = read;
  return done ? { role: done.role, lists: done, draft } : { ...admin, draft };
}
