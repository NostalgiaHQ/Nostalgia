import type { NameInLine } from "@/lib/et/hud/killLine";
import type { WhoView } from "@/lib/et/hud/view";
import css from "./Who.module.scss";

export const YOU = "You";
/** What they are called in a line. */
export const calledIn = ({ name, you }: WhoView): string => (you ? YOU : name);

interface Props {
  who: WhoView;
  className?: string;
  /** Where there is little room: how the name fits it. */
  fit?: NameInLine;
}

/** Somebody by name, in the colour of their side. */
export const Who = ({ who, className = "", fit }: Props) => (
  <b
    className={`${css.who} ${className}`}
    data-side={who.side ?? undefined}
    {...(fit && { "data-fits": true, title: who.name, style: { fontSize: fit.size, maxInlineSize: fit.width } })}
  >
    {fit ? fit.lines.map((line, i) => <span key={i}>{line}</span>) : calledIn(who)}
  </b>
);
