"use client";

// A menu in one of its states, over a stand-in for the game (/dev/et). What it asks of the server is written to the
// browser's console.
import { emoteModeOf } from "@nostalgia/theme/src/emotes/codes";
import { useCallback, useState, useSyncExternalStore } from "react";
import type { PreviewAddress } from "@/lib/et/hud/preview/address";
import type { Hud } from "@/lib/et/hud/link";
import type { MenuOpen } from "@/lib/et/hud/preview/moments";
import { EtHud } from "../hud/EtHud";
import { Stage } from "../preview/Stage";
import { usePreview } from "../preview/usePreview";
import { TeamMenu, VoiceMenu, VoteMenu } from "./CallMenus";
import { EndMenu } from "./EndMenu";
import { JoinMenu } from "./JoinMenu";
import { ChartMenu, ScoresMenu } from "./MatchMenus";
import { WaitMenu } from "./WaitMenu";

/** These cover the game, or show what of the HUD belongs to them themselves. */
const COVERS: ReadonlySet<MenuOpen["menu"]> = new Set(["join", "chart", "scores", "end"]);

const never = () => () => {};
const EMOTES = emoteModeOf("etobj");
const log = (...words: unknown[]) => console.info("[et]", ...words);
const sent = (orders: readonly string[]) => log("sends", orders.join(" | "));

export function MenusPreview({ address }: { address: PreviewAddress }) {
  const { hud, open: first } = usePreview(address, sent);
  // A menu that shuts leaves the HUD; the page's address opens it again.
  const [open, setOpen] = useState<MenuOpen | null>(first);
  const close = useCallback(() => setOpen(null), []);
  // Names are measured to fit, which the server that sends this page can't.
  const measured = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return (
    <Stage back={address.back}>
      {measured && (
        <>
          <EtHud hud={hud} emotes={EMOTES} corner covered={open !== null && COVERS.has(open.menu)} />
          {open && <PreviewMenu hud={hud} open={open} onOpen={setOpen} onClose={close} />}
        </>
      )}
    </Stage>
  );
}

interface Props {
  hud: Hud;
  open: MenuOpen;
  onOpen: (menu: MenuOpen) => void;
  onClose: () => void;
}
/** The open menu alone. */
export function PreviewMenu({ hud, open, onOpen, onClose }: Props) {
  switch (open.menu) {
    case "join":
      return <JoinMenu hud={hud} start={open} onDone={onClose} onClose={onClose} />;
    case "wait":
      return (
        <WaitMenu
          hud={hud}
          start={open.open}
          onAll={() => onOpen({ menu: "join", step: "class", picks: open.picks, said: "" })}
        />
      );
    case "chart":
      return <ChartMenu hud={hud} />;
    case "scores":
      return <ScoresMenu hud={hud} />;
    case "end":
      return <EndMenu hud={hud} emotes={EMOTES} start={open.part} />;
    case "voice":
      return <VoiceMenu hud={hud} start={open.list} onClose={onClose} />;
    case "team":
      return <TeamMenu hud={hud} start={open.list} onClose={onClose} />;
    case "vote":
      return <VoteMenu hud={hud} start={open.list} onClose={onClose} />;
    // The HUD draws these itself: a question, being wounded, and what one sees through a scope.
    case "ask":
    case "sight":
      return null;
  }
}
