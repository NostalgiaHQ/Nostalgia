// The game mode's name in the corner of the loading screen (design/play-glass-loading.html): the crest where the mode
// has a drawn one, and lettering for the others.
import type { CSSProperties } from "react";
import type { LoadingArt } from "@/lib/game/loadingArt";
import css from "./ModeTitle.module.scss";

export function ModeTitle({ art }: { art: LoadingArt }) {
  if (art.frame)
    return (
      <div
        className={css.crest}
        data-crest={art.mode}
        role="img"
        aria-label={art.name}
        style={{ "--crest": `url("${art.frame}")` } as CSSProperties}
      />
    );
  const [first, second] = art.lettering;
  return (
    <div className={css.lettering}>
      <b>
        {first}
        {second && <i>{second}</i>}
      </b>
      <small>{art.tagline}</small>
    </div>
  );
}
