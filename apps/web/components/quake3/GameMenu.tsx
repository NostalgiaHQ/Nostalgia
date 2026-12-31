// The Esc menu over the game: back to the match, the settings, full screen, the invite link and the way out. A modal
// dialog, so the keyboard stays in it and the game behind takes no clicks.
import { useRef, useState } from "react";
import { copyText } from "@/lib/game/clipboard";
import { fullscreenKeys, useIsFullscreen } from "@/lib/game/fullscreenState";
import type { Box } from "@/lib/shared/pictureSize";
import type { HudLink } from "@/lib/quake3/hud/link";
import type { Quake3Setup } from "@/lib/quake3/setup";
import { useModal } from "../game/setup/modal";
import { ChevIcon, FullscreenIcon, LeaveIcon, LinkIcon, PictureIcon, PlayIcon, PowerIcon } from "../Icons";
import { AdminRow } from "./AdminMenu";
import css from "./Quake3.module.scss";
import { SetupRows } from "./SetupRows";
import { SideRow, Sides } from "./Sides";

type Props = {
  server: string;
  map: string;
  fps: number;
  ping: number;
  setup: Quake3Setup;
  box: Box;
  invite: string;
  /** What the page knows of the match, for its teams. */
  link: HudLink | undefined;
  onChange: (setup: Quake3Setup) => void;
  /** Left out where the window is full screen by itself. */
  onFullscreen?: () => void;
  quit?: { run: () => void; keys?: string };
  /** Opens the admins' bar over the game. */
  onAdmin: () => void;
  onResume: () => void;
  onLeave: () => void;
};

export function GameMenu(props: Props) {
  const { server, map, fps, ping, setup, box, invite, link, onChange } = props;
  const { onFullscreen, quit, onAdmin, onResume, onLeave } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const resume = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<"menu" | "settings" | "sides">("menu");
  const [copied, setCopied] = useState<boolean | null>(null);
  const fullscreen = useIsFullscreen();
  useModal(dialog, resume);
  const copy = () =>
    void copyText(invite, { clipboard: navigator.clipboard, document }).then((worked) => setCopied(worked));
  return (
    <dialog
      ref={dialog}
      className={css.menu}
      aria-label={{ menu: "Menu", settings: "Settings", sides: "Choose a side" }[view]}
      onCancel={(e) => {
        e.preventDefault();
        onResume();
      }}
    >
      {view === "sides" && link ? (
        <Sides link={link} onBack={() => setView("menu")} onChosen={onResume} />
      ) : view === "settings" ? (
        <>
          <header className={css.back}>
            <button type="button" className={css.round} aria-label="Back to the menu" onClick={() => setView("menu")}>
              <ChevIcon />
            </button>
            <h2>Settings</h2>
            <span className={css.now}>{fps} fps now</span>
          </header>
          <SetupRows setup={setup} box={box} onChange={onChange} />
          {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the button that opened this view is gone */}
          <button type="button" autoFocus className={css.done} onClick={() => setView("menu")}>
            Done
          </button>
        </>
      ) : (
        <>
          <header>
            <p className={css.status} data-live>
              The match goes on
            </p>
            <h2 className={css.title}>{server}</h2>
            <p className={css.where}>
              {map} · {ping} ms
            </p>
          </header>
          <button ref={resume} type="button" className={css.main} onClick={onResume}>
            <PlayIcon />
            Resume <kbd>Esc</kbd>
          </button>
          <div className={css.list}>
            {link && <SideRow link={link} onOpen={() => setView("sides")} />}
            {link && <AdminRow link={link} onOpen={onAdmin} />}
            <button type="button" onClick={() => setView("settings")}>
              <PictureIcon />
              Settings<small>Picture, mouse, HUD</small>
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
      )}
    </dialog>
  );
}
