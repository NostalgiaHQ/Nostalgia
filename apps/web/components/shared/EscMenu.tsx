// The Esc menu over a game: back to the match, what the game has of its own, the settings, full screen, the invite link
// and the way out. A modal dialog, so the keyboard stays in it and the game behind takes no clicks.
import { type ReactNode, useRef, useState } from "react";
import { copyText } from "@/lib/game/clipboard";
import { fullscreenKeys, useIsFullscreen } from "@/lib/game/fullscreenState";
import { useModal } from "../game/setup/modal";
import { ChevIcon, FullscreenIcon, LeaveIcon, LinkIcon, PictureIcon, PlayIcon, PowerIcon } from "../Icons";
import css from "./Page.module.scss";
import { useLostFocus } from "./useLostFocus";

/** What every game's Esc menu is given. */
export type EscMenuProps = {
  server: string;
  map: string;
  fps: number;
  ping: number;
  invite: string;
  /** Left out where the window is full screen by itself. */
  onFullscreen?: () => void;
  /** Closes the app, in the game client. */
  quit?: { run: () => void; keys?: string };
  onResume: () => void;
  onLeave: () => void;
};

type Props = EscMenuProps & {
  /** Over the server's name: how the match stands. */
  status: string;
  /** Under it: the map and the connection. */
  where: string;
  /** The settings, and the few words that say what is in them. */
  settings: { rows: ReactNode; about: string };
  /** A view of the game's own in place of the menu. */
  other?: { label: string; view: ReactNode } | null;
  /** The game's own rows: before the settings, and before the way out. */
  first?: ReactNode;
  last?: ReactNode;
};

export function EscMenu({ settings, other, ...menu }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const resume = useRef<HTMLButtonElement>(null);
  const [sets, setSets] = useState(false);
  useModal(dialog, resume);
  return (
    <dialog
      ref={dialog}
      className={css.menu}
      aria-label={other?.label ?? (sets ? "Settings" : "Menu")}
      onCancel={(e) => {
        e.preventDefault();
        menu.onResume();
      }}
    >
      {other ? (
        other.view
      ) : sets ? (
        <>
          <header className={css.back}>
            <button type="button" className={css.round} aria-label="Back to the menu" onClick={() => setSets(false)}>
              <ChevIcon />
            </button>
            <h2>Settings</h2>
            <span className={css.now}>{menu.fps} fps now</span>
          </header>
          {settings.rows}
          {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the button that opened this view is gone */}
          <button type="button" autoFocus className={css.done} onClick={() => setSets(false)}>
            Done
          </button>
        </>
      ) : (
        <Rows {...menu} resume={resume} about={settings.about} onSettings={() => setSets(true)} />
      )}
    </dialog>
  );
}

type RowsProps = Omit<Props, "settings" | "other"> & {
  resume: React.RefObject<HTMLButtonElement | null>;
  about: string;
  onSettings: () => void;
};

function Rows({ server, status, where, invite, first, last, about, resume, ...on }: RowsProps) {
  const { onSettings, onFullscreen, quit, onResume, onLeave } = on;
  const [copied, setCopied] = useState<boolean | null>(null);
  const fullscreen = useIsFullscreen();
  // Back from another view, whose button is gone.
  useLostFocus(resume);
  const copy = () =>
    void copyText(invite, { clipboard: navigator.clipboard, document }).then((worked) => setCopied(worked));
  return (
    <>
      <header>
        <p className={css.status} data-live>
          {status}
        </p>
        <h2 className={css.title}>{server}</h2>
        <p className={css.where}>{where}</p>
      </header>
      <button ref={resume} type="button" className={css.main} onClick={onResume}>
        <PlayIcon />
        Resume <kbd>Esc</kbd>
      </button>
      <div className={css.list}>
        {first}
        <button type="button" onClick={onSettings}>
          <PictureIcon />
          Settings<small>{about}</small>
        </button>
        {onFullscreen && document.fullscreenEnabled && (
          <button type="button" onClick={onFullscreen}>
            <FullscreenIcon />
            {fullscreen ? "Leave full screen" : "Full screen"}
            <kbd>{fullscreenKeys()}</kbd>
          </button>
        )}
        <button type="button" onClick={copy}>
          <LinkIcon />
          Copy invite link
          <small role="status">{copied === null ? "" : copied ? "Copied" : "Couldn't copy"}</small>
        </button>
        {last}
        <button type="button" className={css.leave} onClick={onLeave}>
          <LeaveIcon />
          Leave server
        </button>
        {quit && (
          <button type="button" onClick={quit.run}>
            <PowerIcon />
            Quit Nostalgia
            {quit.keys && <kbd>{quit.keys}</kbd>}
          </button>
        )}
      </div>
    </>
  );
}
