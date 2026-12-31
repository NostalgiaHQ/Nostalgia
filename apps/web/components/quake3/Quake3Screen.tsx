"use client";

// The page that plays Quake III Arena (design/quake3-play.html, option B): the server over its mode's picture with one
// glass card, which turns from the setup into the wait; then the game, with only two small solid pills over it, and the
// Esc menu. The canvas is there from the start and never hidden, only covered: a hidden one costs Chrome's graphics
// process gigabytes.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { catchPointerLockRefusals, freeMouse } from "@/lib/game/engine/pointerLock";
import { pageFullscreen, toggleFullscreen } from "@/lib/game/fullscreen";
import { isFullscreenShortcut, useIsFullscreen, useMouseTaken } from "@/lib/game/fullscreenState";
import { watchMouse } from "@/lib/shared/mouse";
import type { Box } from "@/lib/shared/pictureSize";
import { guardKeys } from "@/lib/quake3/input";
import type { OwnFile } from "@/lib/quake3/ownFile";
import { ownHud } from "@/lib/quake3/hud/match";
import type { Session, SessionView } from "@/lib/quake3/session";
import { type PasswordDoor, WRONG_PASSWORD } from "@/lib/game/serverPassword";
import type { Quake3Setup } from "@/lib/quake3/setup";
import type { Brand } from "../game/Brand";
import { FullscreenIcon, LogoIcon, MenuIcon } from "../Icons";
import { PasswordForm } from "../join/PasswordForm";
import { useServerPassword } from "../join/useServerPassword";
import { JoinCard } from "../shared/JoinCard";
import { type Licence, LicenceWindow } from "../shared/LicenceWindow";
import { AdminMenu } from "./AdminMenu";
import { GameMenu } from "./GameMenu";
import { ArenaHud } from "./hud/ArenaHud";
import { OwnFileCard } from "./OwnFileCard";
import css from "./Quake3.module.scss";
import { OwnFileRow, SetupCard } from "./SetupCard";

export type Quake3Server = {
  name: string;
  map: string;
  players: number;
  slots: number;
  /** Its mode, in words. The page's root has it as `data-mode`, for the colours. */
  modeName: string;
};

export type Quake3ScreenProps = {
  server: Quake3Server;
  /** The mode's picture, or null for one that isn't painted: the scene then has the mode's colours. */
  picture: string | null;
  setup: Quake3Setup;
  /** The file this server's players bring themselves, or null when it sends every file. */
  own: OwnFile | null;
  /** The licence that has to come with the files the server sends. */
  licence: Licence;
  /** Keeps the setup for the next game. */
  keep: (setup: Quake3Setup) => void;
  /** Starts the game on `canvas`. Called once. */
  open: (setup: Quake3Setup, box: Box, canvas: HTMLCanvasElement, password?: string) => Session;
  /** For a server with a password: asked for before anything of the game loads. */
  password?: PasswordDoor;
  /** The server's map and players now, or null when it can't say. */
  look: () => Promise<{ map: string; players: number } | null>;
  invite: string;
  exit: { href: string; label: string };
  /** Whose page this is, where it isn't Nostalgia's own. */
  brand?: Brand;
  /** What the game client does its own way: the player has chosen and pressed Join before this page opens. */
  client?: Quake3Client;
};

export type Quake3Client = {
  /** Closes the app, from the Esc menu. The window plays full screen by itself, so nothing here offers that. */
  quit: { run: () => void; keys?: string };
};

const NOT_STARTED: SessionView = { step: "engine", files: null, played: false, fps: 0, ping: 0, reason: null };
const nothing = () => () => {};
/** Whose files the licence is about. */
const FILES =
  "id Software gives away Quake III Arena’s demo and its 1.32 patch. Their files come to you under this licence.";
/** Esc may both free the mouse and reach the page. The two together are one press. */
const ONE_PRESS_MS = 200;
/** The server's page asks the game server for its state every 2 s. */
const LOOK_AFTER_MS = 3000;
/** How long the hint about Esc stays over the game. */
const HINT_MS = 6000;

const boxOf = (canvas: HTMLCanvasElement | null): Box => ({
  width: canvas?.clientWidth || window.innerWidth,
  height: canvas?.clientHeight || window.innerHeight,
  ratio: window.devicePixelRatio,
});

export function Quake3Screen(props: Quake3ScreenProps) {
  const { server, picture, own, licence, keep, open, look, invite, exit, brand, client } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const door = props.password;
  const { ask, submit } = useServerPassword(door);
  const allowed = ask.kind === "open";
  const [setup, setSetup] = useState(props.setup);
  /** Where the player's own file is: in this browser, in the page while it is open, or not here yet. */
  const [ownAt, setOwnAt] = useState<"browser" | "page" | null>(own?.here ? "browser" : null);
  const [session, setSession] = useState<Session | null>(null);
  const [box, setBox] = useState<Box>(() => boxOf(null));
  const [menu, setMenu] = useState(false);
  const [reading, setReading] = useState(false);
  const [hint, setHint] = useState(true);
  const [now, setNow] = useState({ map: server.map, players: server.players });
  const view = useSyncExternalStore(session?.subscribe ?? nothing, session?.snapshot ?? (() => NOT_STARTED));
  const taken = useMouseTaken();
  const fullscreen = useIsFullscreen();
  const playing = session !== null && view.step === "playing";
  const inGame = playing && !menu;
  const hud = session?.hud;
  const ours = useSyncExternalStore(
    hud?.store.subscribe ?? nothing,
    () => hud !== undefined && ownHud(hud.store.get()),
  );
  const corner = !fullscreen && !client;
  /** The HUD's chat box has the keyboard: Esc closes it, and is not a wish for the menu. */
  const typing = useRef(false);
  const onTyping = useCallback((open: boolean) => void (typing.current = open), []);
  /** The admins' bar has it, or gave it back with the press that also frees the mouse. */
  const [adminAsk, setAdminAsk] = useState(0);
  const bar = useRef({ open: false, closed: -Infinity });
  const onBar = useCallback((open: boolean) => {
    if (bar.current.open === open) return;
    bar.current = { open, closed: open ? -Infinity : performance.now() };
  }, []);
  const barHasKeys = useCallback(() => bar.current.open || performance.now() - bar.current.closed < ONE_PRESS_MS, []);
  const gameHasKeys = useRef(false);
  gameHasKeys.current = inGame;
  const menuSince = useRef(0);

  const openMenu = useCallback(() => {
    menuSince.current = performance.now();
    setMenu(true);
  }, []);

  // Right after Esc the browser may refuse; a click on the game asks again.
  const takeMouse = useCallback(() => void canvas.current?.requestPointerLock?.(), []);
  const resume = useCallback(() => {
    setMenu(false);
    takeMouse();
  }, [takeMouse]);

  // Before the engine starts, so that its own listeners come after these.
  useEffect(() => {
    if (canvas.current) catchPointerLockRefusals(canvas.current);
    return guardKeys(window, () => !gameHasKeys.current);
  }, []);

  useEffect(() => {
    const measure = () => {
      const next = boxOf(canvas.current);
      setBox(next);
      session?.resize(next);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [session]);

  // Esc opens and closes the menu, and the engine, which has a menu of its own, never sees it.
  useEffect(() => {
    if (!session) return;
    const onKey = (e: KeyboardEvent) => {
      if (isFullscreenShortcut(e)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && !client) void toggleFullscreen();
        return;
      }
      // The licence window closes itself on Esc, and the guard above keeps the key from the engine.
      if (e.code !== "Escape" || reading || typing.current || bar.current.open) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat || !playing || performance.now() - menuSince.current < ONE_PRESS_MS) return;
      if (menu) resume();
      else openMenu();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [session, playing, menu, reading, openMenu, resume, client]);

  // The player took the mouse back, or left full screen by themselves: they are after a menu.
  useEffect(() => {
    if (!inGame) return;
    const stopMouse = watchMouse(document, () => {
      if (!typing.current && !barHasKeys()) openMenu();
    });
    const stopFullscreen = pageFullscreen().onLeave((ours) => {
      if (!ours) openMenu();
    });
    return () => {
      stopMouse();
      stopFullscreen();
    };
  }, [inGame, openMenu, barHasKeys]);

  // Everything but the game is clicked.
  useEffect(() => {
    if (session && !inGame) freeMouse(document);
  }, [session, inGame]);
  // A new map takes the menu away: it is about the match that ended. The game takes the licence window away.
  useEffect(() => {
    if (playing) setReading(false);
    else setMenu(false);
  }, [playing]);

  useEffect(() => {
    if (!playing) return;
    const seen = setTimeout(() => setHint(false), HINT_MS);
    const asked = setTimeout(() => void look().then((said) => said && setNow(said)), LOOK_AFTER_MS);
    return () => {
      clearTimeout(seen);
      clearTimeout(asked);
    };
  }, [playing, look]);

  const change = (next: Quake3Setup) => {
    setSetup(next);
    keep(next);
    session?.change(next);
  };
  const play = (chosen: Quake3Setup) => {
    if (session || !canvas.current) return;
    setSetup(chosen);
    keep(chosen);
    setSession(open(chosen, boxOf(canvas.current), canvas.current, ask.kind === "open" ? ask.password : undefined));
  };
  // Joined from the launcher: nothing is left to ask, but for a file the player has to bring.
  const join = useRef(play);
  join.current = play;
  const goes = client !== undefined && allowed && (!own || ownAt !== null);
  useEffect(() => {
    if (goes) join.current(setup);
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- once, as the setup is when it may start
  }, [goes]);
  // The game was refused over it, or the server got a new one: another try asks again.
  const refused = view.step === "ended" && view.reason === WRONG_PASSWORD;
  useEffect(() => {
    if (refused) door?.forget();
  }, [refused, door]);
  const leave = () => {
    void (session?.leave() ?? Promise.resolve()).then(() => window.location.assign(exit.href));
  };

  return (
    <main className={css.screen}>
      {/* SDL finds the canvas by this id. */}
      <canvas ref={canvas} id="canvas" className={css.canvas} aria-label="Quake III Arena" />
      {!playing && (
        <div className={css.scene}>
          <div className={css.wall}>{picture && <img src={picture} alt="" />}</div>
          <header className={css.top}>
            <span className={css.brand}>
              {brand?.mark ?? <LogoIcon />}
              {brand?.name ?? "Nostalgia"}
            </span>
            <nav className={css.links}>
              <button type="button" className={css.link} onClick={() => setReading(true)}>
                Licence
              </button>
              {!session && (
                <a className={css.link} href={exit.href} aria-label={exit.label}>
                  {brand ? (
                    <>
                      Back<span className={css.wide}>&nbsp;to {brand.name}</span>
                    </>
                  ) : (
                    exit.label
                  )}
                </a>
              )}
            </nav>
          </header>
          {reading && <LicenceWindow licence={licence} about={FILES} onClose={() => setReading(false)} />}
          <div className={css.hero}>
            <p className={css.status} data-live={view.step !== "ended" || undefined}>
              {session && view.step !== "ended" ? `Joining as ${setup.name}` : `Quake III Arena, ${server.modeName}`}
            </p>
            <h1>{server.name}</h1>
            <dl>
              <div>
                <dt>Map</dt>
                <dd>{now.map}</dd>
              </div>
              <div>
                <dt>Players</dt>
                <dd>
                  {now.players} of {server.slots}
                </dd>
              </div>
            </dl>
          </div>
          {ask.kind === "asking" ? (
            <section className={css.card} aria-label={`Join ${server.name}`}>
              <PasswordForm
                ask={ask}
                onSubmit={submit}
                back={
                  <a className={css.button} href={exit.href}>
                    Back
                  </a>
                }
                join={`${css.main} ${css.enter}`}
                button={css.button ?? ""}
              />
            </section>
          ) : !allowed ? null : !session && own && !ownAt ? (
            <OwnFileCard
              file={own}
              onAdded={(kept) => setOwnAt(kept ? "browser" : "page")}
              exit={exit}
              keeper={client ? "Nostalgia" : "browser"}
            />
          ) : !session ? (
            client ? null : (
              <SetupCard setup={setup} box={box} onChange={change} onPlay={play}>
                {own && (
                  <OwnFileRow
                    name={own.name}
                    kept={ownAt === "browser"}
                    onRemove={() => void own.remove().then(() => setOwnAt(null))}
                  />
                )}
              </SetupCard>
            )
          ) : view.step === "ended" ? (
            <section className={css.card} role="alert">
              <h2>The game has ended</h2>
              <p className={css.reason}>{view.reason}</p>
              {/* The engine starts once in a page's life. */}
              <button type="button" className={css.main} onClick={() => window.location.reload()}>
                Play again
              </button>
              <a className={css.button} href={exit.href}>
                {exit.label}
              </a>
            </section>
          ) : (
            <JoinCard view={view} server={server.name} map={now.map} onCancel={leave} />
          )}
        </div>
      )}
      {/* Before the HUD, whose keys must come after the bar's. */}
      {playing && hud && (
        <AdminMenu link={hud} paused={menu} ask={adminAsk} typing={typing} onOpen={onBar} onResume={takeMouse} />
      )}
      {playing && hud && ours && setup.hud && (
        <ArenaHud
          link={hud}
          paused={menu}
          weaponList={setup.weaponList}
          emoticons={setup.emotes}
          corner={corner}
          onTyping={onTyping}
          onResume={takeMouse}
        />
      )}
      {playing && (
        <div className={css.hud} hidden={menu} data-ours={(ours && setup.hud) || undefined}>
          <p className={css.pill}>
            {view.fps} fps
            <i />
            {view.ping} ms
          </p>
          {corner && (
            <div className={css.rounds}>
              <button type="button" aria-label="Menu" title="Menu (Esc)" onClick={openMenu}>
                <MenuIcon />
              </button>
              {document.fullscreenEnabled && (
                <button type="button" aria-label="Full screen" onClick={() => void toggleFullscreen()}>
                  <FullscreenIcon />
                </button>
              )}
            </div>
          )}
          {!taken ? (
            <p className={css.hint}>Click the game to take the mouse</p>
          ) : (
            hint && (
              <p className={css.hint}>
                <kbd>Esc</kbd>Menu and settings
              </p>
            )
          )}
        </div>
      )}
      {playing && menu && (
        <GameMenu
          server={server.name}
          map={now.map}
          fps={view.fps}
          ping={view.ping}
          setup={setup}
          box={box}
          invite={invite}
          link={hud}
          onChange={change}
          onFullscreen={client ? undefined : () => void toggleFullscreen().then(resume)}
          quit={client?.quit}
          onAdmin={() => {
            resume();
            setAdminAsk((n) => n + 1);
          }}
          onResume={resume}
          onLeave={leave}
        />
      )}
    </main>
  );
}
