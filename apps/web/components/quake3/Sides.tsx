// Choosing a side in the modes with teams, from the Esc menu (design/quake3-team-hud.html, "Choose a side"). A player
// joins on the smaller team by themselves; here they change it, or only watch.
import { useStore } from "@/lib/shared/useStore";
import type { HudLink } from "@/lib/quake3/hud/link";
import { isTeamGame, type Side, SIDE_NAMES } from "@/lib/quake3/hud/servertext";
import { membersOf, neededSide, scoreOf } from "@/lib/quake3/hud/team";
import { ChevIcon, UserIcon } from "../Icons";
import page from "../shared/Page.module.scss";
import css from "./Quake3.module.scss";

type Choice = Side | "auto" | "spectator";

/** The menu's line for it, in the modes that have sides. */
export function SideRow({ link, onOpen }: { link: HudLink; onOpen: () => void }) {
  const teams = useStore(link.store, (s) => isTeamGame(s.rules));
  const side = useStore(link.store, (s) => s.players.get(s.self)?.side ?? null);
  if (!teams) return null;
  return (
    <button type="button" onClick={onOpen}>
      <UserIcon />
      {side ? "Change side" : "Join a team"}
      <small>{side ? `You're on ${SIDE_NAMES[side].toLowerCase()}` : "You're watching"}</small>
    </button>
  );
}

type Props = { link: HudLink; onBack: () => void; onChosen: () => void };
export function Sides({ link, onBack, onChosen }: Props) {
  const own = useStore(link.store, (s) => s.players.get(s.self)?.side ?? null);
  const needed = useStore(link.store, neededSide);
  const choose = (choice: Choice) => {
    link.say(`cmd team ${choice}`);
    onChosen();
  };
  return (
    <>
      <header className={page.back}>
        {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the button that opened this view is gone */}
        <button type="button" autoFocus className={page.round} aria-label="Back to the menu" onClick={onBack}>
          <ChevIcon />
        </button>
        <h2>Choose a side</h2>
      </header>
      <div className={css.sides}>
        <SideCard link={link} side="blue" own={own === "blue"} onChoose={choose} />
        <SideCard link={link} side="red" own={own === "red"} onChoose={choose} />
      </div>
      <div className={page.list}>
        {(own === null || own !== needed) && (
          <button type="button" onClick={() => choose("auto")}>
            Where I’m needed<small>{SIDE_NAMES[needed]}</small>
          </button>
        )}
        {own !== null && (
          <button type="button" onClick={() => choose("spectator")}>
            Just watch
          </button>
        )}
      </div>
      {own !== null && <p className={css.note}>Changing sides costs you a frag.</p>}
    </>
  );
}

const counted = (count: number, what: string) => `${count} ${what}${count === 1 ? "" : "s"}`;

type CardProps = { link: HudLink; side: Side; own: boolean; onChoose: (side: Side) => void };
function SideCard({ link, side, own, onChoose }: CardProps) {
  const score = useStore(link.store, (s) => scoreOf(s, side));
  const players = useStore(link.store, (s) => s.players);
  const members = membersOf({ players }, side);
  return (
    <button type="button" data-side={side} disabled={own} onClick={() => onChoose(side)}>
      <b>{SIDE_NAMES[side]}</b>
      <span>
        {own ? "Your team" : counted(members.length, "player")}, {counted(score, "point")}
      </span>
      <small>{members.map(({ name }) => name).join(", ") || "Nobody"}</small>
    </button>
  );
}
