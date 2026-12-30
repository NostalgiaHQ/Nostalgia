// What Capture the Flag's HUD has besides Team Deathmatch's (design/quake3-ctf-hud.html, B In words): a line under the
// score for each flag that is away, and the flag over the weapon of a player who has one, with what to do with it.
import { useMemo, useState } from "react";
import { flagAdvice, type FlagLine, flagLines, heldFlag } from "@/lib/quake3/hud/flags";
import { SIDE_NAMES } from "@/lib/quake3/hud/servertext";
import css from "./Flags.module.scss";
import { Icon } from "./icons";
import { type Part, useFresh, useHud } from "./read";

/** How long the advice shows. The flag itself stays. */
const ADVICE_MS = 6000;

export function FlagLines(part: Part) {
  // Made anew from every snapshot, so it is compared by what it says.
  const said = useHud(part, (s) => JSON.stringify(flagLines(s)));
  const lines = useMemo(() => JSON.parse(said) as FlagLine[], [said]);
  if (lines.length === 0) return null;
  return (
    <ul className={css.lines} aria-label="Flags">
      {lines.map(({ side, who, what, place, seconds }) => (
        <li key={side} data-flag={side}>
          <Icon name="flag" />
          <span>
            {who && <b>{who}</b>} {what}
            {place && `, ${place}`}
            {seconds !== null && (
              <>
                , returns in <b>{seconds}</b>
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function HeldFlag(part: Part) {
  const held = useHud(part, heldFlag);
  const advice = useHud(part, flagAdvice);
  if (!held) return null;
  return (
    <div className={css.held} data-flag={held}>
      {advice && <Advice key={advice} text={advice} />}
      <Icon name="flag" label={`You have the ${SIDE_NAMES[held].toLowerCase()} flag`} />
    </div>
  );
}

function Advice({ text }: { text: string }) {
  const [since] = useState(() => Date.now());
  return useFresh(since, ADVICE_MS) && <p role="status">{text}</p>;
}
