"use client";

// The map from above, with every point named in its owner's colour, our side's men, and us: small in the corner, as
// close as L sets it, and whole on M. The game's own picture of the map, without the ground around it.
import { type CSSProperties, useEffect, useState } from "react";
import type { FrontLink } from "@/lib/game/dod/attach";
import { isSide } from "@/lib/game/dod/classes";
import type { MapView } from "@/lib/game/dod/client";
import { facing, onPicture, placeOn } from "@/lib/game/dod/overview";
import { useStore } from "@/lib/game/match/useMatch";
import { pointSign, SignIcon } from "./signs";
import css from "./Front.module.scss";

const LOOK_MS = 100;
/** How close the small map is, in turn: the whole of it first. */
export const ZOOMS = [1, 2, 4] as const;
export type Zoom = (typeof ZOOMS)[number];
export const nextZoom = (zoom: Zoom): Zoom => ZOOMS[(ZOOMS.indexOf(zoom) + 1) % ZOOMS.length]!;

export function useOverview(link: Pick<FrontLink, "overview">, map: string): string | undefined {
  const [url, setUrl] = useState<string | undefined>();
  useEffect(() => {
    let live = true;
    setUrl(undefined);
    void link.overview(map).then((found) => {
      if (live) setUrl(found);
    });
    return () => {
      live = false;
    };
  }, [link, map]);
  return url;
}

function useMapView(link: Pick<FrontLink, "map">): MapView {
  const [view, setView] = useState(() => link.map());
  useEffect(() => {
    const timer = setInterval(() => setView(link.map()), LOOK_MS);
    return () => clearInterval(timer);
  }, [link]);
  return view;
}

const share = (part: number) => `${(part * 100).toFixed(2)}%`;

/** `zoom` 1 shows the map whole; closer, it keeps us in the middle. `people` leaves the men out, as before we have a side. */
export function MapSheet({
  link,
  url,
  zoom = 1,
  people = true,
}: {
  link: FrontLink;
  url: string;
  zoom?: number;
  people?: boolean;
}) {
  const view = useMapView(link);
  const points = useStore(link.front, (f) => f.points);
  const names = link.names();
  const us = placeOn(view.picture, view.us);
  // The middle of the window on the sheet, held so the sheet always fills it.
  const middle = (at: number) => Math.min(1 - 0.5 / zoom, Math.max(0.5 / zoom, at));
  const place = ({ left, top }: { left: number; top: number }): CSSProperties => ({
    insetInlineStart: share((left - middle(us.left)) * zoom + 0.5),
    insetBlockStart: share((top - middle(us.top)) * zoom + 0.5),
  });
  const sheet: CSSProperties = {
    inlineSize: share(zoom),
    ...place({ left: 0, top: 0 }),
  };
  return (
    <>
      <img className={css.sheet} src={url} alt="" style={sheet} />
      {points
        .filter((it) => it.visible && onPicture(placeOn(view.picture, it)))
        .map((it) => (
          <span
            key={it.id}
            className={`${css.mapPoint} ${it.owner === 1 ? css.allies : it.owner === 2 ? css.axis : css.nobody}`}
            data-own={isSide(it.owner) || undefined}
            data-busy={it.taking ? "" : undefined}
            style={place(placeOn(view.picture, it))}
          >
            <SignIcon sign={pointSign(it.sign, it.owner)} />
            <b>{names.get(it.id)?.title}</b>
          </span>
        ))}
      {people &&
        view.items.map((it) => {
          const at = placeOn(view.picture, it);
          return onPicture(at) ? (
            <i key={`${it.kind}-${it.id}`} className={css.dot} data-kind={it.kind} style={place(at)} />
          ) : null;
        })}
      {people && onPicture(us) && (
        <svg
          className={css.us}
          viewBox="0 0 20 20"
          style={{ ...place(us), rotate: `${facing(view.picture, view.us.yaw)}deg` }}
          aria-hidden="true"
        >
          <path d="M10 1l6 16-6-3.500L4 17z" />
        </svg>
      )}
    </>
  );
}

export function SmallMap({ link, map, zoom }: { link: FrontLink; map: string; zoom: Zoom }) {
  const url = useOverview(link, map);
  if (!url) return null;
  return (
    <div className={css.smallMap} data-close={zoom > 1 || undefined} role="img" aria-label="Map">
      <MapSheet link={link} url={url} zoom={zoom} />
    </div>
  );
}

export function WholeMap({ link, map }: { link: FrontLink; map: string }) {
  const url = useOverview(link, map);
  return (
    <div className={css.wholeMap} role="img" aria-label="The whole map">
      {url ? <MapSheet link={link} url={url} /> : <p>This map has no picture from above.</p>}
      <small>
        <kbd>M</kbd> closes the map
      </small>
    </div>
  );
}
