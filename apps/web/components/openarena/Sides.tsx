// Choosing a side in the modes with teams, from the Esc menu: the whole picture in two halves, each in its team's colour
// with one of its fighters. A player joins on the smaller team by themselves; here they change it, or only watch.
import { membersOf, neededSide, scoreOf } from "@/lib/quake3/hud/team";
import { type Side, SIDE_NAMES } from "@/lib/quake3/hud/servertext";
import { ChevIcon } from "../Icons";
import { Figure } from "./Figure";
import { type ArenaLink, type Part, useArena } from "./hud/read";
import css from "./Sides.module.scss";

/** Who stands for each team. */
const FIGHTERS: Readonly<Record<Side, string>> = { blue: "sarge-blue", red: "liz-red" };

type Props = { link: ArenaLink; art: string; onBack: () => void; onChosen: () => void };

export function Sides({ link, art, onBack, onChosen }: Props) {
  const part: Part = { link };
  const own = useArena(part, (s) => s.players.get(s.self)?.side ?? null);
  const needed = useArena(part, neededSide);
  const choose = (choice: Side | "auto" | "spectator") => {
    link.say(`cmd team ${choice}`);
    onChosen();
  };
  return (
    <div className={css.sides}>
      <header className={css.top}>
        {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the button that opened this view is gone */}
        <button type="button" autoFocus className={css.back} aria-label="Back to the menu" onClick={onBack}>
          <ChevIcon />
        </button>
        <h2>Choose a side</h2>
        {(own === null || own !== needed) && (
          <button type="button" onClick={() => choose("auto")}>
            Where I’m needed: {SIDE_NAMES[needed].toLowerCase()}
          </button>
        )}
        {own !== null && (
          <button type="button" onClick={() => choose("spectator")}>
            Just watch
          </button>
        )}
      </header>
      <Half {...part} side="blue" art={art} own={own === "blue"} onChoose={choose} />
      <Half {...part} side="red" art={art} own={own === "red"} onChoose={choose} />
      {own !== null && <p className={css.note}>Changing sides costs you a frag.</p>}
    </div>
  );
}

const counted = (count: number, what: string) => `${count} ${what}${count === 1 ? "" : "s"}`;

type HalfProps = Part & { side: Side; art: string; own: boolean; onChoose: (side: Side) => void };
function Half({ link, side, art, own, onChoose }: HalfProps) {
  const score = useArena({ link }, (s) => scoreOf(s, side));
  const players = useArena({ link }, (s) => s.players);
  const members = membersOf({ players }, side);
  const names = members.map(({ name }) => name).join(", ");
  return (
    <button type="button" className={css.half} data-side={side} disabled={own} onClick={() => onChoose(side)}>
      <Figure art={art} of={FIGHTERS[side]} className={css.figure} />
      <b>{SIDE_NAMES[side]}</b>
      <span className={css.team}>
        {own ? "Your team, " : ""}
        {counted(score, "point")}, {counted(members.length, "player")}
        {names && `: ${names}`}
      </span>
    </button>
  );
}
