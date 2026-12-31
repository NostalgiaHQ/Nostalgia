// One player's own numbers at the end of a match: what they did, their skills with the levels won in it, each weapon, and
// where their shots hit. Of others the server tells less, and what it doesn't tell is left out.
import type { PersonView, SkillGain } from "@/lib/et/hud/view";
import { deedsOf, factsOf, percent } from "@/lib/et/menus/tables";
import { RankIcon, SignIcon } from "../Signs";
import css from "./EndPerson.module.scss";
import { Cell, Level } from "./pieces";
import { Facts, Sum } from "./tables";
import table from "./Tables.module.scss";

interface Props {
  person: PersonView;
  /** One's own. */
  own: boolean;
  /** Back to one's own; null: they show. */
  onBack: (() => void) | null;
}
export function EndPerson({ person, own, onBack }: Props) {
  const { name, cls, rank, xp, skills, weapons, body } = person;
  return (
    <section className={css.person} aria-label={own ? "Your numbers" : `The numbers of ${name}`}>
      <h2 className={table.head}>
        {cls && <SignIcon sign={cls} size={20} />}
        <b>{own ? "You" : name}</b>
        {rank && (
          <span>
            <RankIcon level={rank.level} size={15} />
            {rank.name}
          </span>
        )}
        <Sum xp={xp} />
      </h2>
      <Facts facts={factsOf(person)} className={css.facts} />
      <p className={css.deeds}>
        {deedsOf(person, own)}
        {onBack && (
          <button type="button" className={css.back} onClick={onBack}>
            Your numbers
          </button>
        )}
      </p>
      {skills.length > 0 && <Skills skills={skills} />}
      {weapons.length > 0 && <Weapons weapons={weapons} />}
      {body && <Body body={body} />}
    </section>
  );
}

const Skills = ({ skills }: { skills: readonly SkillGain[] }) => (
  <ul className={css.skills}>
    <li className={css.names} aria-hidden="true">
      <span>Skill</span>
      <i>XP</i>
    </li>
    {skills.map(({ skill, name, level, before, xp, won }) => (
      <li key={skill} data-won={level > before || undefined} data-none={xp === 0 || undefined}>
        <Cell art={skill} size={16} />
        <span>
          {name}
          {won && (
            <small>
              level {level}: {won}
            </small>
          )}
        </span>
        <Level level={level} before={before} />
        <i>{xp}</i>
      </li>
    ))}
  </ul>
);

const Weapons = ({ weapons }: Pick<PersonView, "weapons">) => (
  <table className={`${table.table} ${css.weapons}`}>
    <thead>
      <tr>
        <th data-is="sign" aria-label="Its outline" />
        <th>Weapon</th>
        <th data-is="number">Shots</th>
        <th data-is="number">Hits</th>
        <th data-is="number" data-wide>
          Accuracy
        </th>
        <th data-is="number">Kills</th>
      </tr>
    </thead>
    <tbody>
      {weapons.map(({ weapon, shots, hits, accuracy, kills }) => (
        <tr key={weapon.name}>
          <td data-is="sign">
            <Cell art={weapon.art} size={17} />
          </td>
          <td>{weapon.name}</td>
          <td data-is="number">{shots}</td>
          <td data-is="number">{hits}</td>
          <td data-is="number" data-wide>
            {percent(accuracy)}
          </td>
          <td data-is="number" data-main>
            {kills}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);

const PARTS = [
  ["head", "Head"],
  ["arms", "Arms"],
  ["body", "Body"],
  ["legs", "Legs"],
] as const;
/** Where the shots hit, as one bar in parts. */
const Body = ({ body }: { body: NonNullable<PersonView["body"]> }) => (
  <p className={css.body}>
    {PARTS.filter(([part]) => body[part] > 0).map(([part, name]) => (
      <span key={part} data-part={part} style={{ flexGrow: Math.round(body[part] * 100) }}>
        <i>{percent(body[part])}</i>
        {name}
      </span>
    ))}
  </p>
);
