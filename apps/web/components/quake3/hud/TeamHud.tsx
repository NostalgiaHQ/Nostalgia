// What Team Deathmatch's HUD has of its own (design/quake3-team-hud.html, B Faces by the score): both teams' faces on
// either side of the score. The player's team is on the left, each with their health and what they hold, and one in
// trouble has their place on the map under them. A fragged player's face is grey for a moment. Capture the Flag has it too,
// with its flags (FlagHud.tsx).
import { type CSSProperties, useState } from "react";
import { POWERUP_NAMES, WEAPON_NAMES } from "@/lib/quake3/hud/names";
import { SIDE_NAMES } from "@/lib/quake3/hud/servertext";
import {
  conditionOf,
  deathsIn,
  DOWN_MS,
  goalOf,
  leadOf,
  type Member,
  type Team,
  troubles,
} from "@/lib/quake3/hud/team";
import { useWake } from "../../game/overlay/useWake";
import { Face } from "./Face";
import { FlagLines } from "./FlagHud";
import { Icon } from "./icons";
import { clockText, type Part, useHud, useTeams } from "./read";
import css from "./Team.module.scss";

/** More on a side than this, and the faces are smaller, clear of the kill feed. */
const MANY = 5;

export function TeamTop(part: Part) {
  const teams = useTeams(part);
  const down = useDown(part);
  const { own, left, right } = teams;
  const hurt = troubles(teams);
  const many = Math.max(left.members.length, right.members.length) > MANY;
  return (
    <div className={css.top} data-many={many || undefined}>
      <Faces link={part.link} team={left} own={own !== null} down={down} />
      <Score link={part.link} left={left} right={right} />
      <Faces link={part.link} team={right} own={false} down={down} />
      <FlagLines link={part.link} />
      {hurt.length > 0 && <p className={css.trouble}>{hurt.slice(0, 2).join(" · ")}</p>}
    </div>
  );
}

/** Who was fragged a moment ago. */
function useDown(part: Part): ReadonlySet<number> {
  const kills = useHud(part, (s) => s.kills);
  const [now, setNow] = useState(() => Date.now());
  const deaths = [...deathsIn(kills)].filter(([, at]) => now - at < DOWN_MS);
  useWake(deaths.length > 0 ? Math.min(...deaths.map(([, at]) => at)) + DOWN_MS : null, setNow);
  return new Set(deaths.map(([client]) => client));
}

function Faces({ team, own, down, link }: Part & { team: Team; own: boolean; down: ReadonlySet<number> }) {
  const name = own ? `Your team, ${SIDE_NAMES[team.side]}` : SIDE_NAMES[team.side];
  return (
    <ul className={css.faces} data-side={team.side} aria-label={name}>
      {team.members.map((member) => (
        <li
          key={member.client}
          data-condition={member.shape ? conditionOf(member.shape) : undefined}
          data-down={down.has(member.client) || member.shape?.health === 0 || undefined}
        >
          <Face link={link} head={member.head} />
          <Shape {...member} />
        </li>
      ))}
    </ul>
  );
}

function Shape({ name, shape }: Member) {
  if (!shape) return <span className={css.said}>{name}</span>;
  const { health, armour, weapon, powerup, place } = shape;
  const holds = powerup ? POWERUP_NAMES[powerup] : weapon && WEAPON_NAMES[weapon];
  return (
    <>
      <i className={css.bar} style={{ "--full": `${Math.min(100, health)}%` } as CSSProperties} />
      {(powerup ?? weapon) && <Icon name={(powerup ?? weapon)!} />}
      <span className={css.said}>
        {[name, `${health} health`, `${armour} armour`, holds, place].filter(Boolean).join(", ")}
      </span>
    </>
  );
}

function Score({ left, right, ...part }: Part & { left: Team; right: Team }) {
  const clock = useHud(part, (s) => s.clock);
  const goal = useHud(part, goalOf);
  const timed = useHud(part, (s) => (s.rules?.minutes ?? 0) > 0);
  const warm = useHud(part, (s) => s.warmup !== null);
  return (
    <div className={css.score}>
      <b data-side={left.side} aria-label={`${SIDE_NAMES[left.side]}: ${left.score}`}>
        {left.score}
      </b>
      <div role="timer" aria-label={timed ? "Time left" : "Time played"}>
        <b>{warm ? "Warm-up" : clock === null ? "–:––" : clockText(clock)}</b>
        {!warm && <small>{goal > 0 ? `first to ${goal}` : timed ? "left" : "played"}</small>}
      </div>
      <b data-side={right.side} aria-label={`${SIDE_NAMES[right.side]}: ${right.score}`}>
        {right.score}
      </b>
    </div>
  );
}

/** How the match stands, for the card of a frag. */
export function TeamStanding(part: Part) {
  return <>{useHud(part, leadOf)}</>;
}

export function TeamWatching(part: Part) {
  const watched = useHud(part, (s) => (s.follows === null ? null : (s.players.get(s.follows)?.name ?? "a player")));
  const side = useHud(part, (s) => (s.follows === null ? undefined : (s.players.get(s.follows)?.side ?? undefined)));
  return (
    <p className={css.watching}>
      {watched ? (
        <>
          Watching <b data-side={side}>{watched}</b>. <kbd>Click</kbd> for the next player,
        </>
      ) : (
        <>
          <kbd>Click</kbd> to see through a player’s eyes,
        </>
      )}{" "}
      <kbd>Esc</kbd> to choose a side
    </p>
  );
}
