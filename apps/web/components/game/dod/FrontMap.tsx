"use client";

// The map from above, whole, with every point named in its owner's colour, our side's men, and us: on M, and beside the
// side and class menus. It is our own field map of it (@nostalgia/protocol/fieldMaps), or for a map without one the
// game's own picture, without the ground around it.
import { fieldMap } from "@nostalgia/protocol/fieldMaps";
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import type { FrontLink } from "@/lib/game/dod/attach";
import { isSide } from "@/lib/game/dod/classes";
import type { MapView } from "@/lib/game/dod/client";
import type { Point } from "@/lib/game/dod/flags";
import { facing, mapTitle, onPicture, placeOn } from "@/lib/game/dod/overview";
import { useStore } from "@/lib/game/match/useMatch";
import { pointSign, SignIcon } from "./signs";
import css from "./Front.module.scss";

const LOOK_MS = 100;

/** A map from above. `placement` is where our own picture lies; the client tells where the game's does. */
export type Sheet = { src: string; placement?: MapView["picture"] };

/** The map's picture: ours under `pictures`, the page's folder, or the game's; undefined without either. */
export function useSheet(link: Pick<FrontLink, "overview">, map: string, pictures: string | undefined) {
  const ours = useMemo(() => (pictures === undefined ? undefined : fieldMap(map, pictures)), [map, pictures]);
  const [game, setGame] = useState<Sheet | undefined>();
  useEffect(() => {
    let live = true;
    setGame(undefined);
    if (!ours)
      void link.overview(map).then((src) => {
        if (live && src) setGame({ src });
      });
    return () => {
      live = false;
    };
  }, [link, map, ours]);
  return ours ?? game;
}

function useMapView(link: Pick<FrontLink, "map">): MapView {
  const [view, setView] = useState(() => link.map());
  useEffect(() => {
    const timer = setInterval(() => setView(link.map()), LOOK_MS);
    return () => clearInterval(timer);
  }, [link]);
  return view;
}

/** A point's sign in its owner's colour, with its name under it. The radar's are moved by it, and have a tip. */
export function MapSign({
  point,
  name,
  style,
  keep,
}: {
  point: Point;
  name: string | undefined;
  style?: CSSProperties;
  keep?: (el: HTMLElement | null) => void;
}) {
  return (
    <span
      ref={keep}
      className={`${css.mapPoint} ${point.owner === 1 ? css.allies : point.owner === 2 ? css.axis : css.nobody}`}
      data-own={isSide(point.owner) || undefined}
      data-busy={point.taking ? "" : undefined}
      style={style}
    >
      <SignIcon sign={pointSign(point.sign, point.owner)} />
      <b>{name}</b>
      {keep && <i className={css.tip} />}
    </span>
  );
}

const share = (part: number) => `${(part * 100).toFixed(2)}%`;
const place = ({ left, top }: { left: number; top: number }): CSSProperties => ({
  insetInlineStart: share(left),
  insetBlockStart: share(top),
});

/** The whole map in its frame. `people` leaves the men out, as before we have a side. */
export function MapSheet({
  link,
  sheet,
  map,
  people = true,
}: {
  link: FrontLink;
  sheet: Sheet;
  map: string;
  people?: boolean;
}) {
  const view = useMapView(link);
  const lies = sheet.placement ?? view.picture;
  const points = useStore(link.front, (f) => f.points);
  const names = link.names();
  const us = placeOn(lies, view.us);
  return (
    <>
      <img className={css.sheet} src={sheet.src} alt="" />
      {/* The game's own picture has its title drawn on it. */}
      {sheet.placement && <strong className={css.mapTitle}>{mapTitle(map)}</strong>}
      {points
        .filter((it) => it.visible && onPicture(placeOn(lies, it)))
        .map((it) => (
          <MapSign key={it.id} point={it} name={names.get(it.id)?.title} style={place(placeOn(lies, it))} />
        ))}
      {people &&
        view.items.map((it) => {
          const at = placeOn(lies, it);
          return onPicture(at) ? (
            <i key={`${it.kind}-${it.id}`} className={css.dot} data-kind={it.kind} style={place(at)} />
          ) : null;
        })}
      {people && onPicture(us) && (
        <svg
          className={css.us}
          viewBox="0 0 20 20"
          style={{ ...place(us), rotate: `${facing(lies, view.us.yaw)}deg` }}
          aria-hidden="true"
        >
          <path d="M10 1l6 16-6-3.5L4 17z" />
        </svg>
      )}
    </>
  );
}

export function WholeMap({ link, map, sheet }: { link: FrontLink; map: string; sheet: Sheet | undefined }) {
  return (
    <div className={css.wholeMap} data-paper={sheet?.placement ? "" : undefined} role="img" aria-label="The whole map">
      {sheet ? <MapSheet link={link} sheet={sheet} map={map} /> : <p>This map has no picture from above.</p>}
      <small>
        <kbd>M</kbd> closes the map
      </small>
    </div>
  );
}
