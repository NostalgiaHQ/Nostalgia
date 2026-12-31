"use client";

// The admins' command bar over Enemy Territory (../shared/useAdminMenu.ts), in the game's brass. The game's console has no
// key on this page.
import { useMemo, useRef } from "react";
import { answers, etBar } from "@/lib/et/hud/admin";
import type { Hud } from "@/lib/et/hud/link";
import { steady } from "@/lib/et/hud/parts";
import { derived } from "@/lib/et/hud/source";
import { useSource } from "@/lib/et/hud/useSource";
import { CommandBar } from "../game/overlay/CommandBar";
import { useHudSize } from "../game/overlay/useHudSize";
import { type AdminMenuProps, useAdminMenu } from "../shared/useAdminMenu";
import css from "./AdminMenu.module.scss";

export function AdminMenu({ hud, ...page }: AdminMenuProps & { hud: Hud }) {
  const root = useRef<HTMLDivElement>(null);
  const { match } = hud;
  const role = useSource(useMemo(() => derived(match, (state) => state.admin.role), [match]));
  const { bar, step, shown } = useAdminMenu({
    ...page,
    role,
    view: () => etBar(match.get()),
    command: (text) => hud.send([text]),
    answers: () => answers(match.get()),
    onShow: hud.board,
  });
  useHudSize(root);
  return (
    <div ref={root} className={css.layer}>
      {shown && <Open hud={hud} bar={bar} onStep={step} />}
    </div>
  );
}

type OpenProps = Pick<Parameters<typeof CommandBar>[0], "bar" | "onStep"> & { hud: Hud };
function Open({ hud, ...rest }: OpenProps) {
  const view = useSource(useMemo(() => derived(steady(hud.match), etBar), [hud]));
  return <CommandBar view={view} {...rest} />;
}
