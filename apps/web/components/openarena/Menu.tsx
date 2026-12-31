// The Esc menu over the game: back to the match, the player's side, character and settings, and the way out. A modal
// dialog over the whole picture, so the keyboard stays in it and the game behind takes no clicks.
import { useRef, useState } from "react";
import { copyText } from "@/lib/game/clipboard";
import { fullscreenKeys, useIsFullscreen } from "@/lib/game/fullscreenState";
import { characterOf } from "@/lib/openarena/characters";
import type { OpenArenaSetup } from "@/lib/openarena/setup";
import type { Box } from "@/lib/shared/pictureSize";
import { useModal } from "../game/setup/modal";
import { ChevIcon, FullscreenIcon, LeaveIcon, LinkIcon, PictureIcon, PlayIcon, PowerIcon, UserIcon } from "../Icons";
import { AdminRow } from "../quake3/AdminMenu";
import { SideRow } from "../quake3/Sides";
import { Cast } from "./Cast";
import { Figure } from "./Figure";
import type { ArenaLink } from "./hud/read";
import css from "./Menu.module.scss";
import { Settings } from "./Settings";
import { Sides } from "./Sides";

type Props = {
  server: string;
  map: string;
  art: string;
  fps: number;
  ping: number;
  setup: OpenArenaSetup;
  box: Box;
  invite: string;
  /** What the page knows of the match, for its teams. */
  link: ArenaLink | undefined;
  onChange: (setup: OpenArenaSetup) => void;
  /** Left out where the window is full screen by itself. */
  onFullscreen?: () => void;
  quit?: { run: () => void; keys?: string };
  /** Opens the admins' bar over the game. */
  onAdmin: () => void;
  onResume: () => void;
  onLeave: () => void;
};

type View = "menu" | "character" | "settings" | "sides";
const TITLES: Readonly<Record<View, string>> = {
  menu: "Menu",
  character: "Change character",
  settings: "Settings",
  sides: "Choose a side",
};

export function Menu(props: Props) {
  const { server, map, art, fps, ping, setup, box, invite, link, onChange } = props;
  const { onFullscreen, quit, onAdmin, onResume, onLeave } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const resume = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<View>("menu");
  const [copied, setCopied] = useState<boolean | null>(null);
  const fullscreen = useIsFullscreen();
  useModal(dialog, resume);
  const back = () => setView("menu");
  const copy = () =>
    void copyText(invite, { clipboard: navigator.clipboard, document }).then((worked) => setCopied(worked));
  const { name } = characterOf(setup.character);
  return (
    <dialog
      ref={dialog}
      className={css.menu}
      aria-label={TITLES[view]}
      onCancel={(e) => {
        e.preventDefault();
        onResume();
      }}
    >
      {view === "sides" && link ? (
        <Sides link={link} art={art} onBack={back} onChosen={onResume} />
      ) : (
        <>
          <Figure art={art} of={setup.character} className={css.figure} />
          <section className={css.panel}>
            {view !== "menu" ? (
              <>
                <header className={css.back}>
                  <button type="button" aria-label="Back to the menu" onClick={back}>
                    <ChevIcon />
                  </button>
                  <h2>{TITLES[view]}</h2>
                  {view === "settings" && <span>{fps} fps now</span>}
                </header>
                {view === "settings" ? (
                  <Settings setup={setup} box={box} onChange={onChange} />
                ) : (
                  <>
                    <Cast
                      art={art}
                      value={setup.character}
                      onChange={(character) => onChange({ ...setup, character })}
                    />
                    <p className={css.note}>You play as {name}. Everyone sees it at once.</p>
                  </>
                )}
                {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the button that opened this view is gone */}
                <button type="button" autoFocus className={css.button} onClick={back}>
                  Done
                </button>
              </>
            ) : (
              <>
                <header>
                  <h2 className={css.title}>{server}</h2>
                  <p className={css.where}>
                    {map}, {fps} fps, {ping} ms
                  </p>
                </header>
                <button ref={resume} type="button" className={css.resume} onClick={onResume}>
                  <PlayIcon />
                  Resume <kbd>Esc</kbd>
                </button>
                <div className={css.list}>
                  {link && <SideRow link={link} onOpen={() => setView("sides")} />}
                  <button type="button" onClick={() => setView("character")}>
                    <UserIcon />
                    Change character<small>{name}</small>
                  </button>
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
          </section>
        </>
      )}
    </dialog>
  );
}
