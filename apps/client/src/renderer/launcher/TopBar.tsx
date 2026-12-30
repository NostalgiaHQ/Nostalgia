// The launcher's top bar: Nostalgia's name with its menu to the website, who's playing, and the way to updates, the game
// files and the settings.
import { LogoIcon } from "@/components/Icons";
import { ProfileAvatar } from "@/components/game/setup/ProfileAvatar";
import type { PlayerProfile } from "@/lib/game/setup/profiles";
import type { ClientUpdates } from "../../shared/api";
import { ChevronIcon, FolderIcon, SlidersIcon } from "./Icons";
import css from "./Launcher.module.scss";
import { SiteMenu } from "./SiteMenu";
import { VersionButton } from "./Updates";

type Props = {
  version: string;
  updates: ClientUpdates | null;
  onUpdates: () => void;
  onFiles?: () => void;
  /** Who's playing, once the launcher is past asking. */
  me?: { profile: PlayerProfile; onSwitch: () => void; onSettings: () => void };
};

export function TopBar({ version, updates, onUpdates, onFiles, me }: Props) {
  return (
    <header className={css.top}>
      <button type="button" className={css.brand} popoverTarget="site-menu" title="Nostalgia on the web">
        <LogoIcon />
        Nostalgia
        <ChevronIcon />
      </button>
      <SiteMenu id="site-menu" />
      {updates ? <VersionButton view={updates} onOpen={onUpdates} /> : <span className={css.version}>{version}</span>}
      {me && (
        <button type="button" className={css.me} title="Switch profile" onClick={me.onSwitch}>
          <ProfileAvatar avatar={me.profile.avatar} name={me.profile.setup.name} size={30} />
          <b>{me.profile.setup.name}</b>
          <span className="sr-only">Switch profile</span>
        </button>
      )}
      {onFiles && (
        <button type="button" className={css.round} aria-label="Game files" title="Game files" onClick={onFiles}>
          <FolderIcon />
        </button>
      )}
      {me && (
        <button
          type="button"
          className={css.round}
          aria-label={`${me.profile.setup.name}'s settings`}
          title="Settings"
          onClick={me.onSettings}
        >
          <SlidersIcon />
        </button>
      )}
    </header>
  );
}
