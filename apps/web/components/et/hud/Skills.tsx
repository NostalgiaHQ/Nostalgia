import type { SkillView } from "@/lib/et/hud/view";
import { SignIcon } from "../Signs";
import css from "./Skills.module.scss";

/** The skills that show in a fight, each with four squares for its levels. */
export const Skills = ({
  skills,
  className = "",
}: {
  skills: readonly SkillView[];
  className?: string | undefined;
}) => (
  <ul className={`${css.skills} ${className}`}>
    {skills.map(({ skill, name, level }) => (
      <li key={skill}>
        <SignIcon sign={skill} size={16} label={`${name}, level ${level}`} />
        <i aria-hidden="true">
          {[1, 2, 3, 4].map((n) => (
            <b key={n} data-on={n <= level || undefined} />
          ))}
        </i>
      </li>
    ))}
  </ul>
);
