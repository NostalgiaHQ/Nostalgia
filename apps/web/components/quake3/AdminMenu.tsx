"use client";

// The admins' command bar over Quake III Arena (../shared/useAdminMenu.ts). The game's console has no key on this page
// (lib/quake3/input.ts).
import { useRef } from "react";
import { quakeBar } from "@/lib/quake3/hud/admin";
import type { HudLink } from "@/lib/quake3/hud/link";
import { isTeamGame } from "@/lib/quake3/hud/servertext";
import { useStore } from "@/lib/shared/useStore";
import { CommandBar } from "../game/overlay/CommandBar";
import { useHudSize } from "../game/overlay/useHudSize";
import { AdminRow as Row } from "../shared/AdminRow";
import { type AdminMenuProps, useAdminMenu } from "../shared/useAdminMenu";
import css from "./AdminMenu.module.scss";

export function AdminMenu({ link, ...page }: AdminMenuProps & { link: HudLink }) {
  const root = useRef<HTMLDivElement>(null);
  const { store } = link;
  const role = useStore(store, (s) => s.admin.role);
  const { bar, step, shown } = useAdminMenu({
    ...page,
    role,
    view: () => quakeBar(store.get()),
    command: link.command,
    answers: () => store.get().vote !== null,
    onShow: (open) => open && link.command("score"),
  });
  useHudSize(root);
  return (
    <div ref={root} className={css.layer}>
      {shown && <Open link={link} bar={bar} onStep={step} />}
    </div>
  );
}

type OpenProps = Pick<Parameters<typeof CommandBar>[0], "bar" | "onStep"> & { link: HudLink };
function Open({ link, ...rest }: OpenProps) {
  const { store } = link;
  // One by one: the rest of the match changes with every snapshot.
  const admin = useStore(store, (s) => s.admin);
  const players = useStore(store, (s) => s.players);
  const rows = useStore(store, (s) => s.rows);
  const rules = useStore(store, (s) => s.rules);
  const self = useStore(store, (s) => s.self);
  return (
    <div className={css.bar} data-teams={isTeamGame(rules) || undefined}>
      <CommandBar view={quakeBar({ admin, players, rows, rules, self })} {...rest} />
    </div>
  );
}

/** The Esc menu's line for it, for those with a role. */
export const AdminRow = ({ link, onOpen }: { link: HudLink; onOpen: () => void }) => (
  <Row role={useStore(link.store, (s) => s.admin.role)} onOpen={onOpen} />
);
