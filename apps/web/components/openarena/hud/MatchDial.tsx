// A Tournament round a clock (design/openarena-hud.html, 1 Round the clock): a mark for every frag where it happened, the
// left player's outside the scale and the right one's inside. Large, on the scoreboard, each has its weapon.
import type { CSSProperties, ReactNode } from "react";
import { arc, CENTRE, mark, point, turn } from "@/lib/openarena/hud/dial";
import { matchLine } from "@/lib/quake3/hud/duel";
import { WEAPON_NAMES } from "@/lib/quake3/hud/names";
import { iconShape } from "../../quake3/hud/icons";
import { clockText } from "../../quake3/hud/read";
import css from "./Dial.module.scss";
import { type Part, useArena } from "./read";

type MatchDialProps = Part & {
  size: number;
  /** Whose frags are outside. */
  left: number | null;
  sudden: boolean;
  whole?: boolean;
  children: ReactNode;
};
/** A drawing of 32 at this scale is 9 across. */
const SMALL = 9 / 32;

export function MatchDial({ link, size, left, sudden, whole = false, children }: MatchDialProps) {
  const story = useArena({ link }, (s) => s.story);
  const players = useArena({ link }, (s) => s.players);
  const played = useArena({ link }, (s) => s.played);
  const rules = useArena({ link }, (s) => s.rules);
  const { now, marks } = matchLine({ ...link.store.get(), story, played, rules }, left);
  const ring = whole ? 40 : 47;
  const name = (client: number) => players.get(client)?.name ?? "A player";
  return (
    <div
      className={css.dial}
      data-tone={sudden ? "hot" : "cream"}
      data-whole={whole || undefined}
      style={{ "--dial": size } as CSSProperties}
    >
      <svg
        viewBox="0 0 120 120"
        className={`${css.gauge} ${css.match}`}
        data-tone={sudden ? "hot" : undefined}
        role="img"
      >
        <title>The match so far</title>
        <circle className={css.back} cx={CENTRE} cy={CENTRE} r="59" />
        <path className={css.track} d={arc(ring, 1)} />
        {now > 0 && <path className={css.fill} d={arc(ring, now)} />}
        <g className={css.frags}>
          {marks.map(({ id, seconds, side, killer, victim, cause, along }) => {
            const away = side === "left" ? 1 : -1;
            const [x, y] = point(ring + away * 11, turn(along));
            const how = killer === null ? "died" : (WEAPON_NAMES[cause as keyof typeof WEAPON_NAMES] ?? cause);
            return (
              <g key={id} data-side={side}>
                <title>{`${clockText(seconds)}: ${name(killer ?? victim)}, ${how}`}</title>
                <path
                  className={css.frag}
                  d={whole ? mark(along, ring, ring + away * 5) : mark(along, ring + away * 2, ring + away * 10)}
                />
                {whole && (
                  <path
                    className={css.weapon}
                    transform={`translate(${x - 4.5} ${y - 4.5}) scale(${SMALL})`}
                    {...iconShape(cause)}
                  />
                )}
              </g>
            );
          })}
        </g>
      </svg>
      {children}
    </div>
  );
}
