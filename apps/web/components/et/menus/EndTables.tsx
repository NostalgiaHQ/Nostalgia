// The players of both sides at the end of a match. A line shows that player's own numbers in place of one's own.
import { CLASSES } from "@/lib/et/hud/classes";
import type { EndSide } from "@/lib/et/hud/view";
import { written } from "@/lib/et/hud/pieces";
import { SignIcon } from "../Signs";
import css from "./EndTables.module.scss";
import { Choices, stopOf } from "./pieces";
import { Name, SideHead } from "./tables";
import table from "./Tables.module.scss";

interface Props {
  sides: readonly EndSide[];
  /** Whose numbers show. */
  looked: number | null;
  crowded: boolean;
  wide: boolean;
  onLook: (client: number) => void;
}
export const EndTables = ({ sides, ...rest }: Props) => (
  <div className={css.tables}>
    {sides.map((side) => (
      <SideTable key={side.side} side={side} {...rest} />
    ))}
  </div>
);

/** Until the server has told it. */
const told = (number: number | null): string => (number === null ? "–" : String(number));

function SideTable({
  side: { side, xp, rows },
  looked,
  crowded,
  wide,
  onLook,
}: Omit<Props, "sides"> & { side: EndSide }) {
  const stop = stopOf(rows.map(({ client }) => client === looked));
  return (
    <Choices label={side === "axis" ? "Players of the Axis" : "Players of the Allies"}>
      <SideHead side={side} xp={xp} after={3} />
      <table className={`${table.table} ${css.table}`} data-crowded={crowded || undefined}>
        <thead>
          <tr>
            <th data-is="sign" aria-label="Class" />
            <th>Name</th>
            <th data-is="number">XP</th>
            <th data-is="number">Kills</th>
            <th data-is="number">Helped</th>
            <th data-is="number">Deaths</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.client} data-you={row.you || undefined} data-looked={row.client === looked || undefined}>
              <td data-is="sign">{row.cls && <SignIcon sign={row.cls} size={17} label={CLASSES[row.cls].name} />}</td>
              <td>
                {/* The button lies over the whole line. */}
                <button
                  type="button"
                  className={`${table.cell} ${css.line}`}
                  aria-pressed={row.client === looked}
                  title={row.you ? undefined : `Show the numbers of ${row.name}`}
                  tabIndex={i === stop ? 0 : -1}
                  onClick={() => onLook(row.client)}
                >
                  <Name name={row.name} width={wide ? 196 : 280} size={crowded ? 15 : 17} />
                </button>
              </td>
              <td data-is="number" data-main>
                {written(row.xp)}
              </td>
              <td data-is="number">{told(row.kills)}</td>
              <td data-is="number">{told(row.assists)}</td>
              <td data-is="number">{told(row.deaths)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Choices>
  );
}
