// Who's playing? (design/desktop-games.html): the profiles as glass tiles. Pick yourself and press Next; the pencil opens
// the profile's settings (ProfileWindows.tsx). Opened from a nostalgia:// link, it names that server and Next is Join.
import type { ListedGame } from "@nostalgia/protocol";
import { useEffect, useState } from "react";
import { PlayIcon } from "@/components/Icons";
import { ProfileAvatar } from "@/components/game/setup/ProfileAvatar";
import { MAX_PROFILES, type PlayerProfile } from "@/lib/game/setup/profiles";
import { Backdrop } from "./Backdrop";
import { PencilIcon, PlusIcon } from "./Icons";
import css from "./Launcher.module.scss";
import { HOME_PICTURE } from "./modes";

/** A server a nostalgia:// link opened, and what it said about itself. */
export type LinkTarget = { address: string; name?: string; map?: string; game?: ListedGame; locked?: true };

type Props = {
  profiles: readonly PlayerProfile[];
  picked: string | undefined;
  onPick: (id: string) => void;
  /** Next, or Join for a link, as the profile `id`. */
  onNext: (id: string) => void;
  onSettings: (id: string) => void;
  onAdd: () => void;
  link: LinkTarget | null;
  onDropLink: () => void;
  /** A window is open over the screen: the screen's keys wait. */
  busy: boolean;
};

export function WhoScreen({ profiles, picked, onPick, onNext, onSettings, onAdd, link, onDropLink, busy }: Props) {
  // The first run has no profile yet: the editor asks for one, once.
  const empty = profiles.length === 0;
  const [askedFirst, setAskedFirst] = useState(false);
  useEffect(() => {
    if (!empty || askedFirst) return;
    setAskedFirst(true);
    onAdd();
  }, [empty, askedFirst, onAdd]);

  // Arrows move between the profiles, Enter goes on as the one picked (or the tile it's pressed on), Esc drops a link.
  useEffect(() => {
    if (busy) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      const ids = profiles.map((p) => p.id);
      if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && ids.length > 0) {
        e.preventDefault();
        const at = ids.indexOf(picked ?? "");
        const id = ids[Math.min(ids.length - 1, Math.max(0, at < 0 ? 0 : at + (e.key === "ArrowRight" ? 1 : -1)))]!;
        onPick(id);
        document.getElementById(tileId(id))?.focus();
      } else if (e.key === "Enter") {
        const target = e.target instanceof HTMLElement ? e.target : null;
        const tile = target?.closest<HTMLElement>("[data-profile]")?.dataset.profile;
        if (target instanceof HTMLButtonElement && !tile) return;
        const id = tile ?? picked;
        if (!id) return;
        e.preventDefault();
        onNext(id);
      } else if (e.key === "Escape" && link) onDropLink();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, profiles, picked, onPick, onNext, link, onDropLink]);

  return (
    <>
      <Backdrop pictures={[HOME_PICTURE]} />
      <div className={css.center}>
        <h1>Who&apos;s playing?</h1>
        <p>
          {link
            ? `Joining ${link.name || link.address}${link.map ? `, on ${link.map}` : ""}`
            : "Your name and settings go with you into every game."}
        </p>
        <ul className={css.people}>
          {profiles.map((p) => (
            <li key={p.id}>
              <button
                id={tileId(p.id)}
                type="button"
                className={css.person}
                data-profile={p.id}
                aria-pressed={p.id === picked}
                onClick={() => onPick(p.id)}
                onDoubleClick={() => onNext(p.id)}
              >
                <ProfileAvatar avatar={p.avatar} name={p.setup.name} size={78} />
                <b>{p.setup.name}</b>
              </button>
              <button
                type="button"
                className={css.edit}
                aria-label={`${p.setup.name}'s settings`}
                title="Settings"
                onClick={() => onSettings(p.id)}
              >
                <PencilIcon />
              </button>
            </li>
          ))}
          {profiles.length < MAX_PROFILES && (
            <li>
              <button type="button" className={css.person} onClick={onAdd}>
                <span className={css.plus}>
                  <PlusIcon />
                </span>
                <b>Add profile</b>
              </button>
            </li>
          )}
        </ul>
        <div className={css.acts}>
          {link && (
            <button type="button" className="btn lg" onClick={onDropLink}>
              Not now
            </button>
          )}
          <button type="button" className="btn primary lg" disabled={!picked} onClick={() => picked && onNext(picked)}>
            {link && <PlayIcon />}
            {link ? "Join" : "Next"}
          </button>
        </div>
      </div>
    </>
  );
}

const tileId = (id: string) => `profile-${id}`;
