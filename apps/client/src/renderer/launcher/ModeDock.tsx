// The dock under the servers: every mode of every game by its picture. One shows its servers alone; All shows every one.
import { Fragment, useEffect, useRef } from "react";
import { GridIcon } from "./Icons";
import css from "./Launcher.module.scss";
import type { Shown } from "./list";
import { GAME_DOCK, modeName, modeThumb } from "./modes";

type Props = { shown: Shown; onShow: (shown: Shown) => void };

export function ModeDock({ shown, onShow }: Props) {
  const dock = useRef<HTMLElement>(null);
  // Where the window is too small for all of it, what shows comes into sight.
  useEffect(() => {
    const at = dock.current?.querySelector<HTMLElement>(
      shown.game ? `[data-game="${shown.game}"]` : 'button[aria-pressed="true"]',
    );
    if (at) dock.current?.scrollTo({ left: at.offsetLeft - dock.current.offsetLeft - 24 });
  }, [shown]);
  return (
    <nav ref={dock} className={css.dock} aria-label="Game modes">
      <button type="button" aria-pressed={!shown.game && !shown.mode} onClick={() => onShow({})}>
        <span className={css.icon} data-symbol>
          <GridIcon />
        </span>
        All
      </button>
      {GAME_DOCK.map(({ game, modes }) => (
        <Fragment key={game}>
          <i className={css.cut} data-game={game} />
          {modes.map((mode) => {
            const picture = modeThumb(mode);
            return (
              <button key={mode} type="button" aria-pressed={shown.mode === mode} onClick={() => onShow({ mode })}>
                <span className={css.icon} data-mode={mode}>
                  {picture && <img src={picture} alt="" />}
                </span>
                <span className={css.label} title={modeName(mode)}>
                  {modeName(mode)}
                </span>
              </button>
            );
          })}
        </Fragment>
      ))}
    </nav>
  );
}
