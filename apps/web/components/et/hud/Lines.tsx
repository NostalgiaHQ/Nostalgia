"use client";

// The lines that come and go at the edges of the picture: who died by what at the right, and news of the match at the left,
// under the round map. How long each stays is the match's (lib/et/hud/feed.ts).
import { ENDS, fitNames, GAP, LETTERS, lineWidth } from "@/lib/et/hud/killLine";
import type { HudParts } from "@/lib/et/hud/link";
import { useSource } from "@/lib/et/hud/useSource";
import type { KillView } from "@/lib/et/hud/view";
import { SignIcon } from "../Signs";
import { WeaponIcon, widthAt } from "../Weapons";
import css from "./Lines.module.scss";
import { measure } from "./measure";
import { calledIn, Who } from "./Who";

interface KillsProps {
  parts: Pick<HudParts, "kills">;
  /** The picture's width in the HUD's own pixels. */
  wide: number;
}
export function Kills({ parts, wide }: KillsProps) {
  const kills = useSource(parts.kills);
  if (kills.length === 0) return null;
  return (
    <ol className={css.kills} aria-label="Kills">
      {kills.map((kill) => (
        <Kill key={kill.key} kill={kill} width={lineWidth(wide)} />
      ))}
    </ol>
  );
}

const DRAWN = 15;
const TEAMMATE = "teammate";

function Kill({ kill: { by, who, weapon, head, teamKill, words }, width }: { kill: KillView; width: number }) {
  // All that stands beside the names keeps its size.
  const others = [
    widthAt(weapon.art, DRAWN),
    ...(head ? [DRAWN] : []),
    ...(by ? [] : [measure(words) * LETTERS.size]),
    ...(teamKill ? [measure(TEAMMATE) * DRAWN] : []),
  ];
  const people = by ? [by, who] : [who];
  const gaps = (people.length + others.length - 1) * GAP;
  const room = width - ENDS - gaps - others.reduce((sum, one) => sum + one, 0);
  const fits = fitNames(people.map(calledIn), room, measure);
  return (
    <li data-team-kill={teamKill || undefined}>
      {by && <Who who={by} fit={fits[0]!} />}
      <WeaponIcon art={weapon.art} height={DRAWN} label={weapon.name} className={css.with} />
      {head && <SignIcon sign="head" size={DRAWN} label="Headshot" />}
      <Who who={who} fit={fits.at(-1)!} />
      {!by && <span>{words}</span>}
      {teamKill && <em>{TEAMMATE}</em>}
    </li>
  );
}

export function News({ parts }: { parts: Pick<HudParts, "news"> }) {
  const news = useSource(parts.news);
  return (
    <ol className={css.news} aria-label="News of the match">
      {news.map(({ key, sign, text, big }) => (
        <li key={key} data-big={big || undefined}>
          <SignIcon sign={sign} size={big ? 18 : 15} />
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );
}
