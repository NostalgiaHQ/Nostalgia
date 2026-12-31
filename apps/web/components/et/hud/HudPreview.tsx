"use client";

// The HUD in one moment of a match, over a stand-in for the game (/dev/et), with its own keys: T, Y and U open the chat box,
// F1 and F2 answer, comma and full stop zoom the round map. Nobody hears what is sent.
import { emoteModeOf } from "@nostalgia/theme/src/emotes/codes";
import type { PreviewAddress } from "@/lib/et/hud/preview/address";
import { Stage } from "../preview/Stage";
import { usePreview } from "../preview/usePreview";
import { EtHud } from "./EtHud";

export function HudPreview({ address }: { address: PreviewAddress }) {
  const { hud } = usePreview(address);
  return (
    <Stage back={address.back}>
      <EtHud hud={hud} emotes={emoteModeOf("etobj")} corner />
    </Stage>
  );
}
