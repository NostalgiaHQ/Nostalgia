// The best in each field of a match.
import { fitLine } from "@/lib/et/hud/fit";
import type { AwardView } from "@/lib/et/hud/view";
import { measure } from "../hud/measure";
import css from "./EndBest.module.scss";
import { Cell, InSide } from "./pieces";

interface Props {
  awards: readonly AwardView[];
  /** The width a name and its number have, in the menus' own pixels. */
  room: number;
  /** With a heading: where they take turns, the button says it. */
  title: boolean;
}
export const EndBest = ({ awards, room, title }: Props) => (
  <section className={css.best} aria-label="The best">
    {title && <h3>The best</h3>}
    <ul>
      {awards.map(({ sign, field, name, side, you, value }) => (
        <li key={field} data-you={you || undefined}>
          <Cell art={sign} />
          <div>
            <small>{field}</small>
            <p>
              <InSide
                side={you ? null : side}
                style={{ fontSize: fitLine(name, room - value.length * 8, 15, measure) }}
              >
                {you ? "You" : name || "nobody"}
              </InSide>
              {name && value && <i>{value}</i>}
            </p>
          </div>
        </li>
      ))}
    </ul>
  </section>
);
