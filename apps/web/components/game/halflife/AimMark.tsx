// Half-Life's crosshair as we draw it (lib/game/halflife/crosshair.ts), for the HUD and for the settings' preview.
import type { CSSProperties } from "react";
import type { CrosshairDrawing } from "@/lib/game/halflife/crosshair";
import { type SuitCrosshair, suitColour } from "@/lib/game/setup/suitCrosshair";

/** The drawing's box, in the path's units: the game's own pictures are as large. Longer marks reach out of it. */
const BOX = 24;
/** How far the dark edge reaches past the line, on both sides together. */
const EDGE = 1.1;

type Props = { drawing: CrosshairDrawing; settings: SuitCrosshair; className?: string };

/** Its size goes to the style sheet as `--aim-size`, in the HUD's units. */
export function AimMark({ drawing: { path, line, scale }, settings, className }: Props) {
  return (
    <svg
      className={className}
      style={{ "--aim-size": BOX * scale } as CSSProperties}
      viewBox={`${-BOX / 2} ${-BOX / 2} ${BOX} ${BOX}`}
      overflow="visible"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={settings.translucent ? 0.6 : 1}
      aria-hidden="true"
    >
      {settings.edge && <path d={path} stroke="#000" strokeOpacity="0.8" strokeWidth={line + EDGE} />}
      <path d={path} stroke={suitColour(settings.colour)} strokeWidth={line} />
    </svg>
  );
}
