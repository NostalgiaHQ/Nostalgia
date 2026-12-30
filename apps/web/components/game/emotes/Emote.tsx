// One of the chat's pictures (design/chat-emotes.html, B Characters): the mode's character in a mood, or a named one, as
// a sticker with a white edge. Drawn in the page, so it is sharp on any screen and there is no file to wait for.
import { type EmoteMode, type EmoteName, isMood } from "@/lib/shared/emotes";
import type { Drawing, Shape } from "./draw";
import css from "./Emotes.module.scss";
import { HEAD_ART } from "./heads";
import { MOOD_ART } from "./moods";
import { NAMED_ART } from "./named";

/** How far the white edge stands out of the drawing. */
const EDGE = 1.2;

export const drawingOf = (mode: EmoteMode, name: EmoteName): Drawing =>
  isMood(name) ? [...HEAD_ART[mode], ...MOOD_ART[name]] : NAMED_ART[name];

function Path({ shape: { d, fill, stroke, width = 0, dash, turn }, edge }: { shape: Shape; edge?: boolean }) {
  return (
    <path
      d={d}
      fill={fill ? (edge ? "#fff" : fill) : "none"}
      stroke={edge ? "#fff" : stroke}
      strokeWidth={edge ? width + EDGE * 2 : stroke && width}
      strokeDasharray={dash}
      strokeLinecap={dash ? "butt" : undefined}
      transform={turn && `rotate(${turn.join(" ")})`}
    />
  );
}

export function Emote({ mode, name }: { mode: EmoteMode; name: EmoteName }) {
  const drawing = drawingOf(mode, name);
  return (
    <svg className={css.emote} viewBox="-2 -2 36 36" role="img" aria-label={name}>
      {drawing.map((shape, i) => (
        <Path key={`edge${i}`} shape={shape} edge />
      ))}
      {drawing.map((shape, i) => (
        <Path key={i} shape={shape} />
      ))}
    </svg>
  );
}
