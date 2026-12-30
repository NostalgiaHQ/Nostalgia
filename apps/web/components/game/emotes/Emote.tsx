// One of the chat's pictures (packages/theme/src/emotes/art.ts).
import { EMOTE_BOX, layersOf } from "@nostalgia/theme/src/emotes/art";
import type { EmoteMode, EmoteName } from "@nostalgia/theme/src/emotes/codes";
import css from "./Emotes.module.scss";

export function Emote({ mode, name }: { mode: EmoteMode; name: EmoteName }) {
  return (
    <svg className={css.emote} viewBox={EMOTE_BOX} role="img" aria-label={name}>
      {layersOf(mode, name).map(({ d, fill = "none", stroke, width, dash, turn }, i) => (
        <path
          key={i}
          d={d}
          fill={fill}
          stroke={stroke}
          strokeWidth={stroke && width}
          strokeDasharray={dash}
          strokeLinecap={dash ? "butt" : undefined}
          transform={turn && `rotate(${turn.join(" ")})`}
        />
      ))}
    </svg>
  );
}
