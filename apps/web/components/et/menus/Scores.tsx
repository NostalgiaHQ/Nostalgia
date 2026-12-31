"use client";

// The scores while Tab is held: both sides with one's own at the left, one's own numbers so far, and who watches. Of an
// enemy the game tells no class, rank or state, only that they carry the papers. A side of sixteen fits; a longer list goes
// with the wheel and with Page Up and Page Down.
import type { ScoreRow, ScoresView, SideScores } from "@/lib/et/hud/view";
import { count } from "@/lib/et/hud/pieces";
import { SKILL_NAMES } from "@/lib/et/hud/skills";
import { written } from "@/lib/et/hud/pieces";
import { isCrowded, percent, STATE_WORDS } from "@/lib/et/menus/tables";
import { CLASSES, type ClassName } from "@/lib/et/hud/classes";
import { useScoreboardScroll } from "../../game/overlay/useScoreboardScroll";
import { KeyAt, READY_KEYS } from "../Key";
import { RankIcon, SignIcon } from "../Signs";
import { heightWithin, WeaponIcon } from "../Weapons";
import { Menu } from "./Menu";
import { MenuClock } from "./pieces";
import css from "./Scores.module.scss";
import { Name, Numbers, SideHead } from "./tables";
import table from "./Tables.module.scss";

export function Scores({
  view,
  cls,
}: {
  view: ScoresView;
  /** One's own class, for the line with one's numbers. */ cls: ClassName | null;
}) {
  const { clock, sides, watching, livesCounted, you } = view;
  const list = useScoreboardScroll();
  const crowded = isCrowded(sides);
  // Before the match there is nothing to count.
  const early = clock.phase === "early" || clock.phase === "waits";
  return (
    <Menu label="Scores" veil="light" through className={css.scores}>
      {(room) => (
        <>
          <MenuClock clock={clock} full />
          <div className={css.sheet}>
            <div ref={list} className={css.sides}>
              {sides.map((side) => (
                <SideTable key={side.side} side={side} lives={livesCounted} early={early} crowded={crowded} />
              ))}
            </div>
            {you && !early && !crowded && room !== "low" && <SoFar you={you} cls={cls} />}
            <footer className={css.foot}>
              {watching.length > 0 && (
                <p>
                  <SignIcon sign="binoculars" size={16} label="Watching" />
                  {watching.map(({ name, ping }, i) => (
                    <span key={i}>
                      {name} <i>{ping ?? "joins"}</i>
                    </span>
                  ))}
                </p>
              )}
              {clock.ready !== null && (
                <p className={css.ready}>
                  <span data-on={clock.ready || undefined}>
                    <KeyAt at={READY_KEYS.ready} mute />
                    Ready
                  </span>
                  <span data-on={!clock.ready || undefined}>
                    <KeyAt at={READY_KEYS.not} mute />
                    Not ready
                  </span>
                </p>
              )}
            </footer>
          </div>
        </>
      )}
    </Menu>
  );
}

interface TableProps {
  side: SideScores;
  lives: boolean;
  early: boolean;
  crowded: boolean;
}
function SideTable({ side: { side, xp, ping, rows }, lives, early, crowded }: TableProps) {
  // The own side has the columns of the class and the rank.
  const known = rows.some((row) => row.cls !== null);
  return (
    <section>
      <SideHead side={side} xp={early ? null : xp} after={lives ? 2 : 1}>
        <span>{count(rows.length, "player")}</span>
        {ping !== null && <span title="The middle ping">{ping} ms</span>}
      </SideHead>
      <table className={table.table} data-crowded={crowded || undefined}>
        <thead>
          <tr>
            {known && (
              <>
                <th data-is="sign" aria-label="Class" />
                <th data-is="sign" className={css.rank} aria-label="Rank" />
              </>
            )}
            <th>Name</th>
            <th data-is="number">XP</th>
            <th data-is="number">Ping</th>
            {lives && <th data-is="number">Lives</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Row key={row.client} row={row} known={known} lives={lives} early={early} size={crowded ? 15 : 17} />
          ))}
        </tbody>
      </table>
    </section>
  );
}

interface RowProps {
  row: ScoreRow;
  known: boolean;
  lives: boolean;
  early: boolean;
  size: number;
}
/** The menus' own pixels a name has, by what stands beside it. */
const roomFor = ({ state, medals }: ScoreRow, known: boolean, lives: boolean): number =>
  (known ? 344 : 394) - (lives ? 54 : 0) - (state ? 110 : 0) - medals.length * 17;

function Row({ row, known, lives, early, size }: RowProps) {
  const { state, medals, cls, rank, bot, ping } = row;
  return (
    <tr data-you={row.you || undefined} data-away={state === "waits" || row.lives === -1 || undefined}>
      {known && (
        <>
          <td data-is="sign">{cls && <SignIcon sign={cls} size={17} label={CLASSES[cls].name} />}</td>
          <td data-is="sign" className={css.rank}>
            {rank && <RankIcon level={rank.level} size={14} label={rank.name} />}
          </td>
        </>
      )}
      <td>
        <div className={table.cell}>
          <Name name={row.name} width={roomFor(row, known, lives)} size={size} />
          {state && (
            <small className={css.state} data-state={state}>
              {state === "ready" && <SignIcon sign="tick" size={13} />}
              {STATE_WORDS[state]}
            </small>
          )}
          {!early && medals.length > 0 && (
            <i className={css.medals}>
              {medals.map((skill) => (
                <SignIcon key={skill} sign={skill} size={14} label={`Medal for ${SKILL_NAMES[skill]}`} />
              ))}
            </i>
          )}
        </div>
      </td>
      <td data-is="number" data-main>
        {written(row.xp)}
      </td>
      <td data-is="number">{bot ? "bot" : (ping ?? "joins")}</td>
      {lives && <td data-is="number">{row.lives === null ? "" : row.lives < 0 ? "out" : row.lives}</td>}
    </tr>
  );
}

/** One's own numbers so far, and what one did with each weapon. */
const WEAPONS = 3;
const SoFar = ({ you, cls }: { you: NonNullable<ScoresView["you"]>; cls: ClassName | null }) => (
  <Numbers
    cls={cls}
    name={null}
    facts={[
      ["Kills", written(you.kills)],
      ["Deaths", written(you.deaths)],
      ["Accuracy", percent(you.accuracy)],
      ["Damage", written(you.damage)],
      ["Taken", written(you.taken)],
    ]}
  >
    <ul>
      {you.weapons.slice(0, WEAPONS).map(({ weapon, hits, kills }) => (
        <li key={weapon.name}>
          <WeaponIcon art={weapon.art} height={heightWithin(weapon.art, 17, 48)} />
          <span>
            {weapon.name}
            <small>
              {count(hits, "hit")}, {count(kills, "kill")}
            </small>
          </span>
        </li>
      ))}
    </ul>
  </Numbers>
);
