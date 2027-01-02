// What the page has over a running game besides its HUD: small solid pills, with the frames and the ping, the way into the
// menu, and a hint.
import { toggleFullscreen } from "@/lib/game/fullscreen";
import { FullscreenIcon, MenuIcon } from "../Icons";
import css from "./GamePills.module.scss";

type Props = {
  /** Null while the player has the FPS counter off. */
  fps: number | null;
  ping: number;
  /** The menu is open. */
  hidden: boolean;
  /** Our HUD shows, which has the bottom of the picture. */
  ours: boolean;
  /** The frames and the ping show, at the top left. Not where our HUD has that corner. */
  counts?: boolean;
  corner: boolean;
  /** The game has the mouse. */
  taken: boolean;
  hint: boolean;
  onMenu: () => void;
};

export function GamePills({ fps, ping, hidden, ours, counts = true, corner, taken, hint, onMenu }: Props) {
  return (
    <div className={css.hud} hidden={hidden} data-ours={ours || undefined}>
      {counts && (
        <p className={css.pill}>
          {fps !== null && (
            <>
              {fps} fps
              <i />
            </>
          )}
          {ping} ms
        </p>
      )}
      {corner && (
        <div className={css.rounds}>
          <button type="button" aria-label="Menu" title="Menu (Esc)" onClick={onMenu}>
            <MenuIcon />
          </button>
          {document.fullscreenEnabled && (
            <button type="button" aria-label="Full screen" onClick={() => void toggleFullscreen()}>
              <FullscreenIcon />
            </button>
          )}
        </div>
      )}
      {!taken ? (
        <p className={css.hint}>Click the game to take the mouse</p>
      ) : (
        hint && (
          <p className={css.hint}>
            <kbd>Esc</kbd>Menu and settings
          </p>
        )
      )}
    </div>
  );
}
