"use client";

// The HUD in one moment of a match, over a stand-in for the game (/dev/et), with its own keys: T, Y and U open the chat box,
// ~ the admins' menu, F1 and F2 answer, comma and full stop zoom the round map. Nobody hears what is sent.
import { emoteModeOf } from "@nostalgia/theme/src/emotes/codes";
import { useEffect, useRef } from "react";
import { withAdminPreview } from "@/lib/et/hud/preview/admin";
import type { PreviewAddress } from "@/lib/et/hud/preview/address";
import { AdminMenu } from "../AdminMenu";
import { Stage } from "../preview/Stage";
import { usePreview } from "../preview/usePreview";
import { EtHud } from "./EtHud";

const nothing = () => {};

export function HudPreview({ address }: { address: PreviewAddress }) {
  const { hud } = usePreview(address);
  // The player is the server's owner, so ~ opens the admins' menu.
  useEffect(() => hud.match.update(withAdminPreview), [hud]);
  const typing = useRef(false);
  return (
    <Stage back={address.back}>
      <AdminMenu hud={hud} paused={false} ask={0} typing={typing} onOpen={nothing} onResume={nothing} />
      <EtHud hud={hud} emotes={emoteModeOf("etobj")} corner fps={62} />
    </Stage>
  );
}
