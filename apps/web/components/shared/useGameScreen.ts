// What the screen of a game does around it, whatever it looks like: starts the session, gives the keyboard and the mouse to
// the game or to the page, opens and closes the Esc menu, and follows the window's size and the server's map. The canvas
// is there from the start and never hidden, only covered: a hidden one costs Chrome's graphics process gigabytes.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { catchPointerLockRefusals, freeMouse, mouseKeeper } from "@/lib/game/engine/pointerLock";
import { pageFullscreen, toggleFullscreen } from "@/lib/game/fullscreen";
import { isFullscreenShortcut, useIsFullscreen, useMouseTaken } from "@/lib/game/fullscreenState";
import { type PasswordDoor, WRONG_PASSWORD } from "@/lib/game/serverPassword";
import { watchMouse } from "@/lib/shared/mouse";
import type { Box } from "@/lib/shared/pictureSize";
import { NOT_STARTED, type ScreenSession } from "@/lib/shared/screen";
import { useServerPassword } from "../join/useServerPassword";

/** Where the server is: its map, and how many play. */
export type Now = { map: string; players: number };

type Options<Setup, Game extends ScreenSession<Setup>> = {
  setup: Setup;
  now: Now;
  /** Keeps the setup for the next game. */
  keep: (setup: Setup) => void;
  /** Starts the game on `canvas`. Called once. */
  open: (setup: Setup, box: Box, canvas: HTMLCanvasElement, password?: string) => Game;
  /** The server's map and players now, or null when it can't say. */
  look: () => Promise<Now | null>;
  exit: { href: string };
  /** For a server with a password: asked for before anything of the game loads. */
  password?: PasswordDoor;
  /** Keeps keys from the game's engine while `held` says the page has them. Returns the way to stop. */
  guard: (target: Window, held: () => boolean) => () => void;
  /** The window is a game client's: it is full screen by itself. */
  client: boolean;
  /** The player has chosen before this page opened, and nothing is left to ask but the password. */
  starts: boolean;
};

const nothing = () => () => {};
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

export function useGameScreen<Setup, Game extends ScreenSession<Setup>>(options: Options<Setup, Game>) {
  const { keep, open, look, exit, password: door, guard, client, starts } = options;
  const canvas = useRef<HTMLCanvasElement>(null);
  const { ask, submit } = useServerPassword(door);
  const allowed = ask.kind === "open";
  const [setup, setSetup] = useState(options.setup);
  const [session, setSession] = useState<Game | null>(null);
  const [box, setBox] = useState<Box>(() => boxOf(null));
  const [menu, setMenu] = useState(false);
  const [reading, setReading] = useState(false);
  const [hint, setHint] = useState(true);
  const [now, setNow] = useState(options.now);
  const view = useSyncExternalStore(session?.subscribe ?? nothing, session?.snapshot ?? (() => NOT_STARTED));
  const taken = useMouseTaken();
  const fullscreen = useIsFullscreen();
  const playing = session !== null && view.step === "playing";
  const inGame = playing && !menu;
  /** The HUD's chat box has the keyboard: Esc closes it, and is not a wish for the menu. */
  const typing = useRef(false);
  const onTyping = useCallback((is: boolean) => void (typing.current = is), []);
  /** The admins' bar has it, or gave it back with the press that also frees the mouse. */
  const [adminAsk, setAdminAsk] = useState(0);
  const bar = useRef({ open: false, closed: -Infinity });
  const onBar = useCallback((is: boolean) => {
    if (bar.current.open === is) return;
    bar.current = { open: is, closed: is ? -Infinity : performance.now() };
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
  const [mouse] = useState(() => mouseKeeper(document));
  const takeMouse = useCallback(() => mouse.give(canvas.current), [mouse]);
  const resume = useCallback(() => {
    setMenu(false);
    takeMouse();
  }, [takeMouse]);

  // Before the engine starts, so that its own listeners come after these.
  useEffect(() => {
    if (canvas.current) catchPointerLockRefusals(canvas.current);
    return guard(window, () => !gameHasKeys.current);
  }, [guard]);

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
    if (!session || inGame) return;
    if (menu) return mouse.keepFree();
    freeMouse(document);
  }, [session, inGame, menu, mouse]);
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

  const change = (next: Setup) => {
    setSetup(next);
    keep(next);
    session?.change(next);
  };
  const play = (chosen: Setup) => {
    if (session || !canvas.current) return;
    setSetup(chosen);
    keep(chosen);
    setSession(open(chosen, boxOf(canvas.current), canvas.current, ask.kind === "open" ? ask.password : undefined));
  };
  // Joined from the launcher: nothing is left to ask.
  const join = useRef(play);
  join.current = play;
  const goes = starts && allowed;
  useEffect(() => {
    if (goes) join.current(setup);
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- once, as the setup is when it may start
  }, [goes]);
  // The game was refused over it, or the server got a new one: another try asks again.
  const refused = view.step === "ended" && view.reason === WRONG_PASSWORD;
  useEffect(() => {
    if (refused) door?.forget();
  }, [refused, door]);

  return {
    canvas,
    session,
    view,
    /** The password's card, when there is one to fill in. */
    ask,
    submit,
    setup,
    box,
    now,
    playing,
    menu,
    /** The licence window is open. */
    reading,
    setReading,
    /** The game has the mouse. */
    taken,
    /** The hint about Esc still shows. */
    hint,
    /** The page has its two round buttons in the corner of the picture. */
    corner: !fullscreen && !client,
    /** Whether the chat box has the keyboard, for the admins' bar. */
    typing,
    onTyping,
    onBar,
    /** Counts the Esc menu's Admin menu presses. */
    adminAsk,
    openAdmin: () => {
      resume();
      setAdminAsk((n) => n + 1);
    },
    openMenu,
    takeMouse,
    resume,
    toggleFullscreen: client ? undefined : () => void toggleFullscreen().then(resume),
    change,
    play,
    leave: () => {
      void (session?.leave() ?? Promise.resolve()).then(() => window.location.assign(exit.href));
    },
  };
}
