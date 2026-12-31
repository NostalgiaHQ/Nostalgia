// The last question of joining: where one starts. The places stand on the map and in a list beside it, with what is to do.
import type { Bounds } from "@/lib/et/hud/map";
import { onPicture } from "@/lib/et/hud/map";
import type { JoinView, StartChoice } from "@/lib/et/hud/view";
import { Key } from "../Key";
import type { StepProps } from "./Join";
import css from "./JoinStart.module.scss";
import { At, MapBoard } from "./MapBoard";
import { MapSign } from "./MapSigns";
import { Choices, Pick, stopOf, Tile } from "./pieces";
import { Tasks } from "./Tasks";

/** A name begins at the left of its sign where it would run out of the map. */
const EAST = 0.8;

interface SpotProps {
  start: StartChoice;
  bounds: Bounds;
  onPick: StepProps["onPick"];
}
/** A place on the map: the same choice as in the list, for the mouse. */
function Spot({ start, bounds, onPick }: SpotProps) {
  if (!start.at) return null;
  const at = onPicture(bounds, start.at);
  return (
    <At at={at} front>
      <Pick
        on={start.picked}
        stops={false}
        onPick={() => onPick({ of: "start", id: start.id })}
        className={`${css.spot} ${start.lost ? css.lost : ""} ${at.left > EAST ? css.east : ""}`}
      >
        <Tile sign="spawn" size="small" now={start.picked && !start.lost} />
        <span>{start.name}</span>
        <i>{start.lost ? "lost" : start.players}</i>
      </Pick>
    </At>
  );
}

/** The places under each other. */
export const StartRows = ({ view, onPick }: { view: JoinView; onPick: StepProps["onPick"] }) => {
  const stop = stopOf(view.starts.map(({ picked }) => picked));
  return (
    <Choices label="Where you start" className={css.rows}>
      {view.starts.map((start, i) => (
        <Pick
          key={start.id}
          on={start.picked}
          stops={i === stop}
          onPick={() => onPick({ of: "start", id: start.id })}
          className={`${css.row} ${start.lost ? css.lost : ""}`}
        >
          <Tile sign={start.id ? "spawn" : "reinforcements"} now={start.picked && !start.lost} />
          <span>
            <b>{start.lost ? `${start.name}, lost` : start.name}</b>
            <small>{start.words}</small>
          </span>
          <Key mute>{i + 1}</Key>
        </Pick>
      ))}
    </Choices>
  );
};

export function JoinStart({ view, floors, onPick }: StepProps) {
  const { picture, things, starts, startsKnown, picks } = view;
  return (
    <div className={css.place}>
      {picture && (
        <MapBoard picture={picture} floors={floors} className={css.map}>
          {things
            .filter(({ kind }) => kind !== "start")
            .map((thing) => (
              <At key={thing.key} at={onPicture(picture.bounds, thing.at)}>
                <MapSign thing={thing} small />
              </At>
            ))}
          {starts.map((start) => (
            <Spot key={start.id} start={start} bounds={picture.bounds} onPick={onPick} />
          ))}
        </MapBoard>
      )}
      <div className={css.beside}>
        {startsKnown ? (
          <StartRows view={view} onPick={onPick} />
        ) : (
          <p className={css.unknown}>
            <Tile sign="reinforcements" />
            The game picks where you start this time.
          </p>
        )}
        <Tasks goals={view.goals} sign={picks.side === "axis" ? "bar" : "star"} />
      </div>
    </div>
  );
}
