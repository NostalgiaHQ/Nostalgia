"use client";

// The large map while its key is held: the whole map with one's side, the enemies it has spotted and what is to do, and
// the list of objectives beside it. The game goes on under it and keeps the keyboard and the mouse; only comma and dot,
// which show less or more of the map, are the map's, and digits where not all texts fit.
import { useMemo, useRef, useState } from "react";
import { columnName, type Grid, onPicture } from "@/lib/et/hud/map";
import type { Source } from "@/lib/et/hud/source";
import type { ChartView, GoalView, Live, MapThing, PictureView } from "@/lib/et/hud/view";
import { PAGE_KEYS } from "@/lib/et/keys";
import { goalsInOrder } from "@/lib/et/menus/goals";
import type { NamePlace } from "@/lib/et/menus/labels";
import { inWindow, isInside, type MapWindow, WHOLE, zoomedTo } from "@/lib/et/menus/window";
import { useLive } from "../hud/useLive";
import { KeyAt } from "../Key";
import { SignIcon } from "../Signs";
import css from "./Chart.module.scss";
import { Goals } from "./Goals";
import { At, MapBoard, moveTo } from "./MapBoard";
import { MapName, MapSign, mapWords } from "./MapSigns";
import { Menu } from "./Menu";
import { MenuClock } from "./pieces";
import { useMenuKeys } from "./useMenuKeys";
import { halfOf, useNamePlaces } from "./useNamePlaces";

export interface ChartProps {
  view: ChartView;
  /** parts.floors: the addresses of the map's pictures. */
  floors: readonly (string | null)[];
  /** Where one is and looks: it moves with every picture of the game. */
  live: Source<Live>;
}

export function Chart({ view, floors, live }: ChartProps) {
  const { picture, things, goals, title } = view;
  const [window, setWindow] = useState<MapWindow>(WHOLE);
  /** GoalView.number of the objective whose text is open, where not all fit. */
  const [open, setOpen] = useState<number | null>(null);
  const [allOpen, setAllOpen] = useState(true);
  const order = goalsInOrder(goals.goals);
  const chosen = allOpen
    ? null
    : (order.find(({ number }) => number === open) ?? order.find(isNow) ?? order[0] ?? null);

  useMenuKeys((key) => {
    if (picture && (key === "," || key === ".")) {
      setWindow((before) => zoomedTo(before, key === ".", onPicture(picture.bounds, live.get().at)));
      return true;
    }
    const goal = !allOpen && /^[1-9]$/.test(key) ? order[Number(key) - 1] : undefined;
    if (goal) setOpen(goal.number);
    return goal !== undefined;
  });

  return (
    <Menu label={`Map: ${title}`} veil="corners" through className={css.chart}>
      <MenuClock clock={view.clock} />
      <div className={css.sheet}>
        {picture ? (
          <Board
            picture={picture}
            floors={floors}
            things={things}
            grid={view.grid}
            window={window}
            open={chosen?.number ?? null}
            live={live}
          />
        ) : (
          <p className={css.none}>This map has no picture.</p>
        )}
        <Goals title={title} goals={order} chosen={chosen} onFit={setAllOpen} onOpen={setOpen} />
      </div>
    </Menu>
  );
}
const isNow = ({ state }: GoalView): boolean => state === "now";

interface BoardProps {
  picture: PictureView;
  floors: ChartProps["floors"];
  things: readonly MapThing[];
  grid: Grid | null;
  window: MapWindow;
  open: number | null;
  live: Source<Live>;
}
/** Players lie over what is to do, and that over what stands about. */
const OVER: Readonly<Record<MapThing["kind"], number>> = {
  place: 0,
  mine: 1,
  goal: 2,
  start: 3,
  shell: 4,
  request: 5,
  foe: 6,
  friend: 7,
};

function Board({ picture, floors, things, grid, window, open, live }: BoardProps) {
  const board = useRef<HTMLDivElement>(null);
  const { shown, me } = useMemo(() => {
    const at = (place: MapThing["at"]) => inWindow(window, onPicture(picture.bounds, place));
    return {
      shown: things
        .map((thing) => ({ thing, at: at(thing.at) }))
        .filter((one) => isInside(one.at))
        .toSorted((a, b) => OVER[a.thing.kind] - OVER[b.thing.kind]),
      // The player's own place as it is now: Me moves it on.
      me: at(live.get().at),
    };
  }, [things, window, picture, live]);
  const places = useNamePlaces(board, shown, me);
  return (
    <MapBoard picture={picture} floors={floors} window={window} board={board} className={css.board}>
      {grid && <Lines grid={grid} window={window} />}
      {shown.map(({ thing, at }) => (
        <At key={thing.key} at={at}>
          <Sign thing={thing} open={open} name={places.get(thing.key)} />
        </At>
      ))}
      <Me live={live} picture={picture} window={window} />
      <Legend />
      <ul className={css.words} aria-label="On the map">
        {shown.map(({ thing }) => {
          const words = mapWords(thing);
          return words && <li key={thing.key}>{words}</li>;
        })}
      </ul>
    </MapBoard>
  );
}

const Sign = ({ thing, open, name }: { thing: MapThing; open: number | null; name: NamePlace | undefined }) => (
  <div className={css.sign} style={{ "--half": `${halfOf(thing)}px` } as React.CSSProperties} aria-hidden="true">
    <MapSign thing={thing} open={thing.kind === "goal" && open !== null && thing.goal === open} />
    {name && <MapName thing={thing} {...name} />}
  </div>
);

/** Oneself: written by ref with every picture of the game. */
function Me({ live, picture, window }: { live: Source<Live>; picture: PictureView; window: MapWindow }) {
  const place = useRef<HTMLDivElement>(null);
  const arrow = useRef<HTMLSpanElement>(null);
  useLive(() => {
    const { at, heading } = live.get();
    const here = inWindow(window, onPicture(picture.bounds, at));
    if (place.current) {
      place.current.style.translate = moveTo(here);
      place.current.style.visibility = isInside(here) ? "visible" : "hidden";
    }
    if (arrow.current) arrow.current.style.rotate = `${heading.toFixed(1)}deg`;
  }, live);
  return (
    <div ref={place} className={css.me}>
      <span ref={arrow} title="You">
        <SignIcon sign="me" size={24} />
      </span>
    </div>
  );
}

/** The squares the game names in the side's chat (D 3). */
function Lines({ grid: { columns, rows, width, height }, window }: { grid: Grid; window: MapWindow }) {
  const across = (left: number) => inWindow(window, { left, top: 0 }).left;
  const down = (top: number) => inWindow(window, { left: 0, top }).top;
  const inside = (at: number) => at > 0.02 && at < 0.98;
  const percent = (at: number) => `${(at * 100).toFixed(2)}%`;
  return (
    <div className={css.grid} aria-hidden="true">
      {columns.map((left, i) => [
        inside(across(left)) && (
          <i key={`c${left}`} data-line="column" style={{ insetInlineStart: percent(across(left)) }} />
        ),
        inside(across(left + width / 2)) && (
          <b key={`cn${left}`} data-of="column" style={{ insetInlineStart: percent(across(left + width / 2)) }}>
            {columnName(i)}
          </b>
        ),
      ])}
      {rows.map((top, i) => [
        inside(down(top)) && <i key={`r${top}`} data-line="row" style={{ insetBlockStart: percent(down(top)) }} />,
        inside(down(top + height / 2)) && (
          <b key={`rn${top}`} data-of="row" style={{ insetBlockStart: percent(down(top + height / 2)) }}>
            {i}
          </b>
        ),
      ])}
    </div>
  );
}

const Legend = () => (
  <p className={css.legend}>
    <span>
      <i className={css.foe} />
      enemy seen
    </span>
    <span data-of="own">
      <SignIcon sign="mine" size={15} />
      your mines
    </span>
    <span data-of="foe">
      <SignIcon sign="mine" size={15} />
      mine found
    </span>
    <span>
      <i className={css.said}>
        <SignIcon sign="voice" size={12} />
      </i>
      just called
    </span>
    <span className={css.zoom}>
      <KeyAt at={PAGE_KEYS.wider} mute>
        {" out"}
      </KeyAt>
      <KeyAt at={PAGE_KEYS.nearer} mute>
        {" in"}
      </KeyAt>
      Zoom
    </span>
  </p>
);
