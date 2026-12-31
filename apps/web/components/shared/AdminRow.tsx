// The Esc menu's line for the admins' bar, for those with a role.
import type { Role } from "@nostalgia/protocol/admins";
import { ShieldIcon } from "../Icons";

export function AdminRow({ role, onOpen }: { role: Role; onOpen: () => void }) {
  if (role === "none") return null;
  return (
    <button type="button" onClick={onOpen}>
      <ShieldIcon />
      Admin menu<kbd>~</kbd>
    </button>
  );
}
