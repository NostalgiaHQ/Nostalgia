// The Esc menu over the game: every game's (../shared/EscMenu.tsx), with the choice of a side and the admins' bar.
import { useState } from "react";
import type { HudLink } from "@/lib/quake3/hud/link";
import type { Quake3Setup } from "@/lib/quake3/setup";
import type { Box } from "@/lib/shared/pictureSize";
import { EscMenu, type EscMenuProps } from "../shared/EscMenu";
import { AdminRow } from "./AdminMenu";
import { SetupRows } from "./SetupRows";
import { SideRow, Sides } from "./Sides";

type Props = EscMenuProps & {
  setup: Quake3Setup;
  box: Box;
  /** What the page knows of the match, for its teams. */
  link: HudLink | undefined;
  onChange: (setup: Quake3Setup) => void;
  /** Opens the admins' bar over the game. */
  onAdmin: () => void;
};

export function GameMenu({ setup, box, link, onChange, onAdmin, ...menu }: Props) {
  const [sides, setSides] = useState(false);
  return (
    <EscMenu
      {...menu}
      status="The match goes on"
      where={`${menu.map} · ${menu.ping} ms`}
      settings={{
        rows: <SetupRows setup={setup} box={box} onChange={onChange} />,
        about: "Picture, mouse, HUD",
      }}
      other={
        sides && link
          ? {
              label: "Choose a side",
              view: <Sides link={link} onBack={() => setSides(false)} onChosen={menu.onResume} />,
            }
          : null
      }
      first={
        link && (
          <>
            <SideRow link={link} onOpen={() => setSides(true)} />
            <AdminRow link={link} onOpen={onAdmin} />
          </>
        )
      }
    />
  );
}
