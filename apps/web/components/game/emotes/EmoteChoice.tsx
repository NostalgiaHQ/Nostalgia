"use client";

import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import css from "../overlay/HudPreview.module.scss";

type Props = {
  modes: readonly EmoteMode[];
  emotes: EmoteMode | null;
  onEmotes: (emotes: EmoteMode | null) => void;
};

/** Development only: whose emoticons a HUD preview's chat shows, or none. */
export function EmoteChoice({ modes, emotes, onEmotes }: Props) {
  return (
    <div className={css.moments} role="group" aria-label="Emoticons">
      {[...modes, null].map((mode) => (
        <button
          key={mode ?? "off"}
          type="button"
          className={`btn sm ${mode === emotes ? "primary" : ""}`}
          aria-pressed={mode === emotes}
          onClick={() => onEmotes(mode)}
        >
          {mode ? `Emoticons: ${mode}` : "Emoticons off"}
        </button>
      ))}
    </div>
  );
}
