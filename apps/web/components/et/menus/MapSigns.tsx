// The signs on the map: one's side, the enemies it has spotted, what is to do, mines, cabinets, starting places. They are
// those of the round map, large enough for the class of a player.
import { memo } from "react";
import type { Sign } from "@/lib/et/hud/art";
import { CLASSES, SIDE_NAMES } from "@/lib/et/hud/classes";
import type { FoeThing, FriendThing, GoalThing, MapThing, StartThing } from "@/lib/et/hud/view";
import type { NamePlace } from "@/lib/et/menus/labels";
import { SignIcon } from "../Signs";
import css from "./MapSigns.module.scss";

/** Where somebody looks: a point outside their sign. */
const Looks = ({ heading }: { heading: number | null }) =>
  heading !== null && <i className={css.looks} style={{ rotate: `${Math.round(heading)}deg` }} />;

const manSign = ({ wounded, carries, disguised, cls }: FriendThing): Sign =>
  wounded ? "medic" : carries ? "documents" : disguised ? "disguise" : (cls ?? "team");

function Friend({ man }: { man: FriendThing }) {
  return (
    <>
      <span
        className={css.man}
        data-side={man.side}
        data-mate={man.mate || undefined}
        data-down={man.wounded || undefined}
        data-carries={man.carries || undefined}
      >
        <SignIcon sign={manSign(man)} size={man.wounded ? 19 : 13} />
        <Looks heading={man.wounded ? null : man.heading} />
      </span>
      {man.calls && (
        <span className={css.said}>
          <SignIcon sign={man.calls} size={13} />
        </span>
      )}
    </>
  );
}

const Foe = ({ man }: { man: FoeThing }) => (
  <span className={css.foe} data-side={man.side} data-carries={man.carries || undefined}>
    {(man.carries || man.cls) && <SignIcon sign={man.carries ? "documents" : man.cls!} size={13} />}
    <Looks heading={man.heading} />
  </span>
);

const Goal = ({ goal, open, small }: { goal: GoalThing; open: boolean; small: boolean }) => (
  <span className={css.goal} data-main={goal.main || undefined} data-open={open || undefined} title={goal.name}>
    <SignIcon sign={goal.sign} size={goal.main ? (small ? 17 : 19) : small ? 14 : 15} />
  </span>
);

const Start = ({ start }: { start: StartThing }) => (
  <span className={css.start} data-side={start.side} data-yours={start.yours || undefined}>
    <SignIcon sign="spawn" size={17} />
  </span>
);

interface SignProps {
  thing: MapThing;
  /** An objective whose text shows. */
  open?: boolean;
  /** On the map beside the starting places. */
  small?: boolean;
}
export const MapSign = memo(function MapSign({ thing, open = false, small = false }: SignProps) {
  switch (thing.kind) {
    case "friend":
      return small ? <i className={css.dot} data-side={thing.side} /> : <Friend man={thing} />;
    case "foe":
      return small ? <i className={css.dot} data-side={thing.side} data-foe /> : <Foe man={thing} />;
    case "goal":
      return <Goal goal={thing} open={open} small={small} />;
    case "place":
      return (
        <span className={css.place} title={thing.name}>
          <SignIcon sign={thing.sign} size={13} />
        </span>
      );
    case "mine":
      return (
        <span className={css.mine} data-found={!thing.own || undefined}>
          <SignIcon sign="mine" size={14} />
        </span>
      );
    case "start":
      return <Start start={thing} />;
    case "request":
      return (
        <span className={css.request} style={{ opacity: thing.share }} title={`${thing.name} asks for fire here`}>
          <SignIcon sign="artillery" size={17} />
        </span>
      );
    case "shell":
      return <span className={css.shell} style={{ opacity: thing.share }} title="Your last shell" />;
  }
});

/** The name beside a sign, with how many come back to a starting place. */
export const MapName = memo(function MapName({ thing, side, size, shift = 0 }: { thing: MapThing } & NamePlace) {
  return (
    <b
      className={css.name}
      data-beside={side}
      data-down={(thing.kind === "friend" && thing.wounded) || undefined}
      style={{ fontSize: size, "--shift": `${shift}px` } as React.CSSProperties}
    >
      {thing.name}
      {thing.kind === "start" && (
        <>
          <SignIcon sign="team" size={14} />
          <i>{thing.players}</i>
        </>
      )}
    </b>
  );
});

/** What a sign is, for a list a screen reader can go through. */
export function mapWords(thing: MapThing): string {
  switch (thing.kind) {
    case "friend":
      return [thing.name, thing.cls && CLASSES[thing.cls].name, thing.wounded && "wounded"].filter(Boolean).join(", ");
    case "foe":
      return `${SIDE_NAMES[thing.side]}${thing.cls ? `, ${CLASSES[thing.cls].name}` : ""}, seen`;
    case "goal":
      return [thing.name, thing.verb].filter(Boolean).join(": ");
    case "start":
      return `Start: ${thing.name}, ${thing.players}`;
    default:
      return thing.name;
  }
}
