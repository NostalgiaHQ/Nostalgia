// The dock under the servers: every mode of both games by its picture. One shows its servers alone; All shows every one.
import { Fragment } from "react";
import { GridIcon } from "./Icons";
import css from "./Launcher.module.scss";
import type { Shown } from "./list";
import { GAME_DOCK, modeName, modeThumb } from "./modes";

type Props = { shown: Shown; onShow: (shown: Shown) => void };

export function ModeDock({ shown, onShow }: Props) {
  return (
    <nav className={css.dock} aria-label="Game modes">
      <button type="button" aria-pressed={!shown.game && !shown.mode} onClick={() => onShow({})}>
        <span className={css.icon} data-symbol>
          <GridIcon />
        </span>
        All
      </button>
      {GAME_DOCK.map(({ game, modes }) => (
        <Fragment key={game}>
          <i className={css.cut} />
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
