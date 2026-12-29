// Nostalgia Server's admins (apps/server/native/plugins/nostalgia_admin.sma). The plugin sends each player's role in
// StatusValue slot 44 whenever it changes. What the plugin and the page say to each other, and who may do what, is in
// packages/protocol/src/admins.ts. Pure, so it is unit tested.
import { type AdminLists, type Role, roleOf } from "@nostalgia/protocol/admins";

export * from "@nostalgia/protocol/admins";

/** After the vote kick's 42 and 43. CS clients ignore slots from 8 up. */
export const ADMIN_SLOT = 44;
/** Public shields for slots 1–16 and 17–32, independent of the local player's permissions. */
export const BADGE_SLOT = 62;
export const isBadgeSlot = (index: number): boolean => index === BADGE_SLOT || index === BADGE_SLOT + 1;
export const isAdminSlot = (index: number): boolean => index === ADMIN_SLOT || isBadgeSlot(index);

export function applyBadgeSlot(mask: number, index: number, value: number): number {
  const shift = index === BADGE_SLOT ? 0 : 16;
  return (mask & ~(0xffff << shift)) | ((value & 0xffff) << shift);
}

/** The player's role, and the lists the plugin last sent; null lists before the first. */
export type Admin = { role: Role; lists: AdminLists | null };

/** The role the plugin sent into the state; the same object when nothing changed. Losing the role drops the lists. */
export function applyAdminSlot(admin: Admin | null, value: number): Admin {
  const role = roleOf(value & 0xffff);
  if (admin && admin.role === role) return admin;
  return { role, lists: role === "none" ? null : (admin?.lists ?? null) };
}
