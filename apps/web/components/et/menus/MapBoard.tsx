// The map's picture with what lies on it: the large map, and the one beside the starting places. The picture comes out of
// the player's own packs (lib/et/hud/mapPicture.ts); without one the signs still stand where they belong.
import type { CSSProperties, ReactNode, RefObject } from "react";
import { type OnPicture, ratioOf } from "@/lib/et/hud/map";
import type { PictureView } from "@/lib/et/hud/view";
import { type MapWindow, pictureIn, WHOLE } from "@/lib/et/menus/window";
import css from "./MapBoard.module.scss";

const percent = (share: number): string => `${Math.round(share * 1e4) / 100}%`;
/** Moves something as large as the board by shares of its size, so that a sign walks without any layout. */
export const moveTo = ({ left, top }: OnPicture): string => `${percent(left)} ${percent(top)}`;

interface Props {
  picture: PictureView;
  /** parts.floors: the addresses of the pictures. */
  floors: readonly (string | null)[];
  window?: MapWindow;
  board?: RefObject<HTMLDivElement | null>;
  className?: string;
  children?: ReactNode;
}
export function MapBoard({ picture, floors, window = WHOLE, board, className = "", children }: Props) {
  const url = floors[picture.floor];
  const { left, top, size } = pictureIn(window);
  return (
    <div
      ref={board}
      className={`${css.board} ${className}`}
      style={{ "--ratio": ratioOf(picture.bounds) } as CSSProperties}
    >
      <div className={css.ground}>
        {url && (
          <img
            src={url}
            alt=""
            style={{ left: percent(left), top: percent(top), width: percent(size), height: percent(size) }}
          />
        )}
      </div>
      {children}
    </div>
  );
}

/** Puts a sign's middle at a place of the board. `front`: over the others. */
export const At = ({ at, front = false, children }: { at: OnPicture; front?: boolean; children: ReactNode }) => (
  <div className={css.at} data-front={front || undefined} style={{ translate: moveTo(at) }}>
    {children}
  </div>
);
