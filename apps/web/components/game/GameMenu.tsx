"use client";

// The Esc menu (design/play-glass.html, B): the game and its HUD under darkened glass, and in the middle a live line
// saying the match goes on, the server, a big Resume and the rest as tiles. The game screen opens it on Esc, and when
// full screen ends without its own button; lib/game/gameMenu works out what it offers. While open it keeps the
// keyboard: the arrows and Tab move through it, Enter and Space press, F2 opens the admin bar, and only key ups reach
// the game, so a key held as it opened is let go.
import { type MutableRefObject, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { copyText } from "@/lib/game/clipboard";
import {
  focusOn,
  matchLine,
  menuFocus,
  type MenuItem,
  menuItems,
  type MenuNote,
  type MenuPanel,
  panelFocus,
} from "@/lib/game/gameMenu";
import type { MatchStore } from "@/lib/game/match/store";
import { useMatch } from "@/lib/game/match/useMatch";
import {
  CheckIcon,
  CrosshairIcon,
  ExitFullscreenIcon,
  FullscreenIcon,
  LeaveIcon,
  LinkIcon,
  MusicIcon,
  PictureIcon,
  PlayIcon,
  PowerIcon,
  RadarIcon,
  ShieldIcon,
  UnstuckIcon,
} from "../Icons";
import { BRIGHTNESS, GAMMA, type Picture, showBrightness, showGamma, snap } from "@/lib/game/setup/picture";
import type { RadarStyle } from "@/lib/game/setup/radarStyle";
import type { MusicChoice } from "@/lib/game/td/music";
import type { SuitCrosshair } from "@/lib/game/setup/suitCrosshair";
import { choiceIndex } from "./setup/choiceKeys";
import { Slider } from "./setup/controls";
import { RadarRows } from "./setup/RadarPicker";
import { SuitCrosshairRows } from "./setup/SuitCrosshairPicker";
import { MusicRows } from "./td/MusicRows";
import css from "./GameMenu.module.scss";

/** What a client adds to the menu. */
export type GameMenuExtras = {
  /** The link Copy invite link copies; there's no such item without one. */
  invite?: string;
  /** The desktop app's Quit, with its keys there (⌘Q on a Mac), if it has any. */
  quit?: { run: () => void; keys?: string };
  /** Where the desktop app downloads: the line under the menu points there when the browser takes Esc. */
  appHref?: string;
};

/** What the screen does for an item; Copy invite link and Quit the menu does itself. */
export type MenuPick = Exclude<MenuItem, "invite" | "quit">;

type Props = {
  server: string;
  map: string;
  /** Whether the page is full screen; null where there's none to switch (see MenuContext). */
  fullscreen: boolean | null;
  note: MenuNote;
  extras: GameMenuExtras;
  /** Where Leave server goes, as the client names it ("Back to servers"). */
  leaveTo: string;
  /** The full screen shortcut as this keyboard labels it. */
  fullscreenKeys: string;
  onPick: (item: MenuPick) => void;
  /** The match, for the live line and the admin bar; none before the game's own screens attach. */
  store?: MatchStore;
  /** Half-Life's own live line, in place of Counter-Strike's. */
  live?: ReactNode;
  /** The picture as set now; the Picture item is offered with `onPicture`, which changes it in the running game. */
  picture?: Picture;
  onPicture?: (picture: Picture) => void;
  /** Half-Life's crosshair as set now; the Crosshair item is offered with `onCrosshair`, as the Picture item is. */
  crosshair?: SuitCrosshair;
  onCrosshair?: (crosshair: SuitCrosshair) => void;
  /** The radar as set now; the Radar item is offered with `onRadar`, as the Picture item is. */
  radar?: RadarStyle;
  onRadar?: (radar: RadarStyle) => void;
  /** Tower Defence's music as set now; the Music item is offered with `onMusic`, on servers of that mode. */
  music?: MusicChoice;
  onMusic?: (music: MusicChoice) => void;
  /**
   * Set to a function that goes back from a panel to the tiles and returns true, or returns false when the
   * tiles are showing: the game screen asks it first on Esc.
   */
  back?: MutableRefObject<(() => boolean) | null>;
};

type Copy = "idle" | "copied" | "failed";
const COPY_SHOWN_MS = 2000;

const noStore = () => () => {};

/** What focus stops at: of a radio group only the choice, whose arrow keys move it. */
const CONTROLS = 'button:not([tabindex="-1"]), a[href], input';

/** Moves the choice of the radio group in focus for its keys. The menu keeps every key from the page, the group's too. */
function chooseRadio(e: KeyboardEvent): boolean {
  const group = document.activeElement?.closest('[role="radiogroup"]');
  if (!group || e.key === "ArrowUp" || e.key === "ArrowDown") return false;
  const radios = [...group.querySelectorAll<HTMLElement>('[role="radio"]')];
  const to = choiceIndex(e.key, radios.indexOf(document.activeElement as HTMLElement), radios.length);
  if (to === undefined) return false;
  e.preventDefault();
  radios[to]?.click();
  radios[to]?.focus();
  return true;
}

/** Whether the admin command bar is ours, without a match to ask. */
function useAdmin(store: MatchStore | undefined): boolean {
  return useSyncExternalStore(
    store?.subscribe ?? noStore,
    () => {
      const admin = store?.get().admin;
      return !!admin && admin.role !== "none";
    },
    () => false,
  );
}

/** Whether the server runs Tower Defence, which has music and lets a player out of where they can't move. */
function useTowerDefence(store: MatchStore | undefined): boolean {
  return useSyncExternalStore(
    store?.subscribe ?? noStore,
    () => !!store?.get().td,
    () => false,
  );
}

/** The live line: the match goes on under the menu, with the round's clock, the score and our health. */
function LiveLine({ store }: { store: MatchStore }) {
  const state = useMatch(store, (s) => s);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);
  const { clock, sides, health } = matchLine(state, now);
  const [t, ct] = sides;
  return (
    <p className={css.live}>
      <i className={css.dot} aria-hidden="true" />
      <span className={css.say}>The match goes on</span>
      {clock !== null && <b>{clock}</b>}
      <span>
        <b className={css.t}>
          {t.name} {t.score}
        </b>{" "}
        :{" "}
        <b className={css.ct}>
          {ct.score} {ct.name}
        </b>
      </span>
      {health !== null && <b>{health} HP</b>}
    </p>
  );
}

function Note({ note, appHref }: { note: MenuNote; appHref?: string }) {
  if (note === null) return null;
  let text: ReactNode;
  if (note === "holdToLeave")
    text = (
      <>
        Still in full screen. Hold <kbd>Esc</kbd> to leave it.
      </>
    );
  else if (note === "heldEsc") text = "Holding Esc leaves full screen; a short press opens this menu.";
  else
    text = (
      <>
        This browser takes the game out of full screen on Esc.{" "}
        {appHref ? (
          <>
            Chrome, Edge and the{" "}
            <a href={appHref} target="_blank" rel="noopener">
              Nostalgia app
            </a>{" "}
            keep the game in.
          </>
        ) : (
          "Chrome and Edge keep the game in."
        )}
      </>
    );
  return <p className={css.note}>{text}</p>;
}

export function GameMenu({
  server,
  map,
  fullscreen,
  note,
  extras,
  leaveTo,
  fullscreenKeys,
  onPick,
  store,
  live,
  picture,
  onPicture,
  crosshair,
  onCrosshair,
  radar,
  onRadar,
  music,
  onMusic,
  back,
}: Props) {
  const root = useRef<HTMLElement>(null);
  /** What the menu showed before, for where focus goes. */
  const showed = useRef<"tiles" | MenuPanel | null>(null);
  const admin = useAdmin(store);
  const towerDefence = useTowerDefence(store);
  const [copy, setCopy] = useState<Copy>("idle");
  const [panel, setPanel] = useState<MenuPanel | null>(null);
  const panelOpen = useRef(panel);
  panelOpen.current = panel;
  const items = menuItems({
    fullscreen,
    picture: !!picture && !!onPicture,
    crosshair: !!crosshair && !!onCrosshair,
    radar: !!radar && !!onRadar,
    music: towerDefence && !!music && !!onMusic,
    unstuck: towerDefence,
    admin,
    invite: !!extras.invite,
    quit: !!extras.quit,
  });
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    if (!back) return;
    back.current = () => {
      if (!panelOpen.current) return false;
      setPanel(null);
      return true;
    };
    return () => {
      back.current = null;
    };
  }, [back]);

  useEffect(() => {
    const now = panel ?? "tiles";
    const to = focusOn(showed.current, now);
    showed.current = now;
    const at = {
      resume: "[data-resume]",
      control: 'input[type="range"], [role="radio"][aria-checked="true"]',
      picture: '[data-tile="picture"]',
      crosshair: '[data-tile="crosshair"]',
      radar: '[data-tile="radar"]',
      music: '[data-tile="music"]',
    }[to];
    root.current?.querySelector<HTMLElement>(at)?.focus({ preventScroll: true });
  }, [panel]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Esc is the game screen's, which closes the menu; key ups go on to the game.
      if (e.type === "keyup" || e.code === "Escape") return;
      e.stopImmediatePropagation();
      if (e.type !== "keydown") return;
      if (e.code === "F2" && admin) {
        e.preventDefault();
        if (!e.repeat) pick.current("admin");
        return;
      }
      if (chooseRadio(e)) return;
      const all = [...(root.current?.querySelectorAll<HTMLElement>(CONTROLS) ?? [])];
      const at = all.indexOf(document.activeElement as HTMLElement);
      const to = panelOpen.current
        ? panelFocus(e.key, e.shiftKey, at, all.length)
        : menuFocus(e.key, e.shiftKey, at, all.length);
      if (to === null) return;
      e.preventDefault();
      all[to]?.focus();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    window.addEventListener("keypress", onKey, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKey, { capture: true });
      window.removeEventListener("keypress", onKey, { capture: true });
    };
  }, [admin]);

  useEffect(() => {
    if (copy === "idle") return;
    const back = setTimeout(() => setCopy("idle"), COPY_SHOWN_MS);
    return () => clearTimeout(back);
  }, [copy]);

  const invite = async () => {
    if (!extras.invite) return;
    const button = document.activeElement as HTMLElement | null;
    const worked = await copyText(extras.invite, { clipboard: navigator.clipboard, document });
    // The copy command selects a box of its own, which takes focus from the button.
    button?.focus({ preventScroll: true });
    setCopy(worked ? "copied" : "failed");
  };

  const tile = (item: Exclude<MenuItem, "resume">) => {
    const tiles: Record<typeof item, { icon: ReactNode; label: string; title: string; keys?: string }> = {
      fullscreen: {
        icon: <FullscreenIcon />,
        label: "Full screen",
        title: "Back to the game, in full screen",
        keys: fullscreenKeys,
      },
      exitFullscreen: {
        icon: <ExitFullscreenIcon />,
        label: "Exit full screen",
        title: "Play in the window",
        keys: note === "holdToLeave" ? "Hold Esc" : fullscreenKeys,
      },
      picture: { icon: <PictureIcon />, label: "Picture", title: "Brightness and gamma" },
      crosshair: { icon: <CrosshairIcon />, label: "Crosshair", title: "Its shape, colour and size" },
      radar: { icon: <RadarIcon />, label: "Radar", title: "Its size and shape" },
      music: { icon: <MusicIcon />, label: "Music", title: "Its theme and volume" },
      unstuck: { icon: <UnstuckIcon />, label: "Unstuck", title: "Moves you to the nearest open ground" },
      admin: { icon: <ShieldIcon />, label: "Admin menu", title: "The admin command bar", keys: "F2" },
      invite: {
        icon: copy === "copied" ? <CheckIcon /> : <LinkIcon />,
        label: copy === "copied" ? "Link copied" : copy === "failed" ? "Couldn't copy" : "Copy invite link",
        title: extras.invite ?? "",
      },
      leave: { icon: <LeaveIcon />, label: "Leave server", title: leaveTo },
      quit: { icon: <PowerIcon />, label: "Quit Nostalgia", title: "Close Nostalgia", keys: extras.quit?.keys },
    };
    const { icon, label, title, keys } = tiles[item];
    const press =
      item === "invite"
        ? () => void invite()
        : item === "quit"
          ? () => extras.quit?.run()
          : item === "picture" || item === "crosshair" || item === "radar" || item === "music"
            ? () => setPanel(item)
            : () => onPick(item);
    return (
      <button key={item} type="button" className={css.tile} title={title} onClick={press} data-tile={item}>
        {icon}
        <span>{label}</span>
        {keys && <kbd>{keys}</kbd>}
      </button>
    );
  };

  if (panel === "crosshair" && crosshair && onCrosshair)
    return (
      <div className={`glass ${css.cover} ${css.clear} ${css.beside}`}>
        <section ref={root} className={css.panel} role="dialog" aria-modal="true" aria-label="Crosshair">
          <h2>Crosshair</h2>
          <SuitCrosshairRows crosshair={crosshair} onChange={onCrosshair} inPanel />
          <small>It changes in the game as you pick, and is saved for your next one.</small>
          <button type="button" className={css.tile} onClick={() => setPanel(null)}>
            <span>Back</span>
            <kbd>Esc</kbd>
          </button>
        </section>
      </div>
    );

  if (panel === "radar" && radar && onRadar)
    return (
      <div className={`glass ${css.cover} ${css.clear} ${css.across}`}>
        <section ref={root} className={css.panel} role="dialog" aria-modal="true" aria-label="Radar">
          <h2>Radar</h2>
          <RadarRows radar={radar} onChange={onRadar} inPanel />
          <small>It changes in the game as you pick, and is saved for your next one.</small>
          <button type="button" className={css.tile} onClick={() => setPanel(null)}>
            <span>Back</span>
            <kbd>Esc</kbd>
          </button>
        </section>
      </div>
    );

  if (panel === "music" && music && onMusic)
    return (
      <div className={`glass ${css.cover} ${css.clear} ${css.across}`}>
        <section ref={root} className={css.panel} role="dialog" aria-modal="true" aria-label="Music">
          <h2>Music</h2>
          <MusicRows music={music} onChange={onMusic} />
          <small>It plays while creatures walk. It changes as you pick, and is saved for your next game.</small>
          <button type="button" className={css.tile} onClick={() => setPanel(null)}>
            <span>Back</span>
            <kbd>Esc</kbd>
          </button>
        </section>
      </div>
    );

  if (panel === "picture" && picture && onPicture)
    return (
      <div className={`glass ${css.cover} ${css.clear}`}>
        <section ref={root} className={css.panel} role="dialog" aria-modal="true" aria-label="Picture">
          <h2>Picture</h2>
          <div className={css.row}>
            <span>Brightness</span>
            <Slider
              label="Brightness"
              {...BRIGHTNESS}
              value={picture.brightness}
              onChange={(v) => onPicture({ ...picture, brightness: snap(BRIGHTNESS, v) })}
              show={showBrightness}
            />
          </div>
          <div className={css.row}>
            <span>Gamma</span>
            <Slider
              label="Gamma"
              {...GAMMA}
              value={picture.gamma}
              onChange={(v) => onPicture({ ...picture, gamma: snap(GAMMA, v) })}
              show={showGamma}
            />
          </div>
          <small>Saved for your next game. Some of the change may only show fully on the next map.</small>
          <button type="button" className={css.tile} onClick={() => setPanel(null)}>
            <span>Back</span>
            <kbd>Esc</kbd>
          </button>
        </section>
      </div>
    );

  return (
    <div className={`glass ${css.cover}`}>
      <section ref={root} className={css.menu} role="dialog" aria-modal="true" aria-label={`Menu: ${server}`}>
        {live ?? (store && <LiveLine store={store} />)}
        <h2 className={css.who}>
          <b>{server}</b> <span>{map}</span>
        </h2>
        <button type="button" data-resume="" className={css.resume} onClick={() => onPick("resume")}>
          <PlayIcon />
          <span>Resume</span>
          <kbd>Esc</kbd>
        </button>
        <div className={css.tiles}>{items.filter((i) => i !== "resume").map(tile)}</div>
        <p className={css.said} role="status">
          {copy === "copied" ? "Invite link copied" : copy === "failed" ? "Couldn't copy the invite link" : ""}
        </p>
        <Note note={note} appHref={extras.appHref} />
      </section>
    </div>
  );
}
