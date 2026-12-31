// The dock under the servers (design/home-dock.html, B): every game by its mark, and All. Pressing a game shows its servers
// alone and opens its modes, each of which narrows the list further. A game with one mode has nothing to open.
import { GAME_SITES } from "@nostalgia/protocol/gameSites";
import type { ListedGame } from "@nostalgia/protocol";
import { MARKS } from "@nostalgia/theme/src/gameMarks";
import { GridIcon } from "./Icons";
import css from "./Launcher.module.scss";
import type { Shown } from "./list";
import { GAME_DOCK, modeName, modeThumb, press } from "./modes";

type Props = { shown: Shown; onShow: (shown: Shown) => void };

function Mark({ game }: { game: ListedGame }) {
  const { box, paths } = MARKS[Object.values(GAME_SITES).find((site) => site.game === game)!.id];
  return <svg className={css.mark} viewBox={box} aria-hidden="true" dangerouslySetInnerHTML={{ __html: paths }} />;
}

export function GameDock({ shown, onShow }: Props) {
  return (
    <nav className={css.dock} aria-label="Games">
      <button type="button" aria-pressed={!shown.game} onClick={() => onShow({})}>
        <GridIcon className={css.mark} />
        <span className={css.label}>All</span>
      </button>
      {GAME_DOCK.map(({ game, name, modes }) => {
        const open = shown.game === game;
        return (
          <div key={game} data-open={open || undefined}>
            <button type="button" aria-pressed={open} onClick={() => onShow(press(shown, game))}>
              <Mark game={game} />
              <span className={css.label}>{name}</span>
            </button>
            {open &&
              modes.length > 1 &&
              modes.map((mode) => {
                const picture = modeThumb(mode);
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={shown.mode === mode}
                    onClick={() => onShow(press(shown, game, mode))}
                  >
                    <span className={css.icon} data-mode={mode}>
                      {picture && <img src={picture} alt="" />}
                    </span>
                    <span className={css.label} title={modeName(mode)}>
                      {modeName(mode)}
                    </span>
                  </button>
                );
              })}
          </div>
        );
      })}
    </nav>
  );
}
