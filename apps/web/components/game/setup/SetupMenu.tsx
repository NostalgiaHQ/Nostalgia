import { Fragment, type ReactNode } from "react";
import type { PlayerProfile } from "@/lib/game/setup/profiles";
import { choiceIndex } from "./choiceKeys";
import { ProfileAvatar } from "./ProfileAvatar";
import css from "./SetupWindow.module.scss";

const paths = {
  Profile: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21V19Q4 14 12 14T20 19V21Z",
  Spray: "M4 10Q9 5 14 10V22H4Z M7 7V4H11V7 M15 5H16M19 3H20M19 7H20M4 13H14M4 19H14",
  Crosshair: "M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M1 12H7M17 12H23M12 1V7M12 17V23",
  Radar: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 12L17.5 6.5 M12 7.5a4.5 4.5 0 1 0 4.5 4.5 M8 16H8.1",
  Controls: "M5 10Q5 2 12 2T19 10V14Q19 22 12 22T5 14Z M12 2V10M5 10H19",
  Display: "M2 3H22V18H2Z M8 21H16 M12 18V21M6 7H10M6 10H8",
  Effects: "M10 3Q10 12 2 13Q10 14 10 22Q11 14 18 13Q11 12 10 3Z M18 2V8M15 5H21M20 17V21M18 19H22",
};

export type Section = keyof typeof paths;
const SECTIONS = Object.keys(paths) as Section[];
/** The section of another game, by the game's id. */
type OtherPlace = `game:${string}`;
/** The settings of a game with a page of its own, in a section of its own. */
export type OtherGame = { place: OtherPlace; name: string; section: string; panel: ReactNode };
/** More games' settings in the same window, for a page whose profiles play them all (the game client's launcher). */
export type OtherGames = {
  /** What the window's own sections are under then. */
  own: string;
  games: readonly OtherGame[];
};
/** A section of the window: one of its own, or another game's. */
export type Place = Section | OtherPlace;

/** The other game whose section `place` is. */
export const otherAt = (others: OtherGames | undefined, place: Place): OtherGame | undefined =>
  others?.games.find((game) => game.place === place);

type Props = {
  profile: PlayerProfile;
  name: string;
  section: Place;
  onSection: (section: Place) => void;
  others?: OtherGames;
  onSwitch?: () => void;
  onEdit: () => void;
  /** The profile plays Counter-Strike here: the radar is its own. */
  radar: boolean;
  /** The game played here has a crosshair to choose. */
  crosshair: boolean;
};

export function SetupMenu({ profile, name, section, onSection, onSwitch, onEdit, others, radar, crosshair }: Props) {
  const own = SECTIONS.filter((s) => (s !== "Radar" || radar) && (s !== "Crosshair" || crosshair));
  const entries: { place: Place; label: string; icon: Section; heading?: string }[] = [
    ...own.map((s) => ({ place: s, label: s, icon: s, heading: s === "Spray" ? others?.own : undefined })),
    ...(others?.games ?? []).map((game) => ({
      place: game.place,
      label: game.section,
      icon: "Controls" as const,
      heading: game.name,
    })),
  ];
  return (
    <div className={css.rail}>
      <button type="button" className={css.person} onClick={onSwitch ?? onEdit}>
        <ProfileAvatar avatar={profile.avatar} name={name} size={46} />
        <span>
          <b>{name.trim() || profile.setup.name}</b>
          <small>{onSwitch ? "Switch profile" : "Edit profile"}</small>
        </span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      <nav aria-label="Setup sections">
        {entries.map(({ place, label, icon, heading }, index) => (
          <Fragment key={place}>
            {heading && <h3>{heading}</h3>}
            <button
              type="button"
              aria-pressed={section === place}
              tabIndex={section === place ? 0 : -1}
              onKeyDown={(event) => {
                const at = choiceIndex(event.key, index, entries.length);
                if (at === undefined) return;
                event.preventDefault();
                onSection(entries[at]!.place);
                event.currentTarget.closest("nav")?.querySelectorAll("button")[at]?.focus();
              }}
              onClick={() => onSection(place)}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={paths[icon]} />
              </svg>
              {label}
            </button>
          </Fragment>
        ))}
      </nav>
    </div>
  );
}
