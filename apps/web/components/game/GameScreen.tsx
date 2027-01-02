"use client";

// The game screen (design C): the game fills the window; a loading view covers it until we're in the match, and again
// while the server changes map. Esc opens our menu (GameMenu) instead of the engine's own, the game under glass, in
// full screen too where the browser lets the page keep Esc; where it doesn't, leaving full screen opens the menu
// (lib/game/fullscreen). The desktop app keeps the game full screen itself, so there it offers no way in or out. A full
// server offers Keep trying, which waits for a slot in the engine already running (design/join-full-server.html, A).
import { MODS, modOf, type WebMode } from "@nostalgia/protocol";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { adminKey } from "@/lib/game/adminKey";
import { GAME_CLIENTS, showsRadar } from "@/lib/game/gameClients";
import { keepGuns, readGuns } from "@/lib/game/csdmGuns";
import type { Loadout } from "@/lib/game/match/csdm";
import type { Builds } from "@/lib/game/content/plan";
import type { ContentStore } from "@/lib/game/content/store";
import { type Engine, stopEngine } from "@/lib/game/engine/boot";
import { freeMouse } from "@/lib/game/engine/pointerLock";
import { pageFullscreen, toggleFullscreen } from "@/lib/game/fullscreen";
import { type LeftBy, leftBy, menuNote } from "@/lib/game/gameMenu";
import { initialState } from "@/lib/game/match/state";
import { pauseEsc } from "@/lib/game/match/keys";
import { attachMatch, type MatchLink } from "@/lib/game/match/attach";
import { attachSuit, type SuitLink } from "@/lib/game/halflife/attach";
import { attachFront, type FrontLink } from "@/lib/game/dod/attach";
import { type Chime, prepareChime } from "@/lib/game/chime";
import { holdEsc, holdKey, type MapWatch, watchNextMap } from "@/lib/game/mapChange";
import {
  describe,
  type JoinAdmin,
  type JoinSetup,
  joinServer,
  type JoinStatus,
  type MapChangeStep,
  ServerFull,
  setPicture,
} from "@/lib/game/session";
import { joinSetupFor, sprayPng, type LogoSource } from "@/lib/game/setup/join";
import {
  keepFps,
  keepPicture,
  keepRadarStyle,
  keepSuitCrosshair,
  type ProfileBook,
} from "@/lib/game/setup/profileBook";
import { joinPassword } from "@/lib/game/setup/profiles";
import { type PasswordDoor, WRONG_PASSWORD } from "@/lib/game/serverPassword";
import { DEFAULT_PICTURE, type Picture } from "@/lib/game/setup/picture";
import type { PlaySetup } from "@/lib/game/setup/setup";
import { DEFAULT_RADAR_STYLE, type RadarStyle } from "@/lib/game/setup/radarStyle";
import { DEFAULT_MUSIC, keepMusic, type MusicChoice, readMusic } from "@/lib/game/td/music";
import { DEFAULT_SUIT_CROSSHAIR, type SuitCrosshair } from "@/lib/game/setup/suitCrosshair";
import type { SlotCount, WaitStatus } from "@/lib/game/slotWait";
import { contentReader, installDownloads } from "@/lib/game/engine/downloads";
import { openTransport, type BridgeTarget } from "@/lib/game/transport/open";
import { titleUntilSeen, waitTitle } from "@/lib/game/waitView";
import { fullscreenKeys, useIsFullscreen } from "@/lib/game/fullscreenState";
import { useServerPassword } from "../join/useServerPassword";
import { type Brand, BrandContext } from "./Brand";
import { CornerButtons } from "./CornerButtons";
import { FullServerWindow } from "./FullServerWindow";
import { GameMenu, type GameMenuExtras, type MenuPick } from "./GameMenu";
import { EndWindow } from "./EndWindow";
import { LoadingBackdrop, LoadingView } from "./LoadingView";
import { radarOf } from "./mapArt";
import { FrontLive } from "./dod/FrontLive";
import { FrontOverlay } from "./dod/FrontOverlay";
import { SuitLive } from "./halflife/SuitLive";
import { emoteModeOf } from "@nostalgia/theme/src/emotes/codes";
import { SuitOverlay } from "./halflife/SuitOverlay";
import { GameOverlay } from "./overlay/GameOverlay";
import { PasswordWindow } from "./PasswordWindow";
import { PlayStart } from "./setup/PlayStart";
import css from "./GameScreen.module.scss";

/** `id` is the server's stable ID from the server list: the browser's admin secret is kept per server by it. */
export type GameServerInfo = {
  id: string;
  name: string;
  map: string;
  players: number;
  slots: number;
  region: string | null;
  amxx: boolean;
  /** What it plays, and so which game: Counter-Strike without one. */
  mode?: WebMode;
};

/** Where leaving goes, and the end screen's name for it. */
export type GameExit = {
  href: string;
  label: string;
  /** Hears why a match ended, as the screen goes back to `href` on its own: for that page to say so. */
  onEnded?: (reason: string) => void;
  /** That page can't say why (it's another site): the end window stays, with the way back in it. */
  stays?: boolean;
};

/**
 * The play setup, shown before joining (the play page): the player profiles kept in this browser, from which the
 * player picks who's playing and sets up the game (components/game/setup/PlayStart). Nothing loads or connects until
 * its Play. Without it the screen joins straight away as `name`. With `profile`, who's playing was picked before the
 * screen opened (Nostalgia's game client, whose profiles hold their setup): it joins straight away as that profile, with
 * `password` for a profile that asks for it each time.
 */
export type GameSetup = { book: ProfileBook; profile?: { id: string; password?: string } };

type Props = {
  server: GameServerInfo;
  name: string;
  contentBase: string;
  logoSource?: LogoSource;
  bridge: BridgeTarget;
  exit: GameExit;
  /** Whose page this is, where it isn't Nostalgia's own. */
  brand?: Brand;
  setup?: GameSetup;
  /** For a server with a password: asked for before anything of the game loads. */
  password?: PasswordDoor;
  /** Reads the server's player count now, for waiting out a full server; without it, the wait tries on a backoff. */
  countPlayers?: (signal: AbortSignal) => Promise<SlotCount | null>;
  /** Where the page serves map pictures from (@nostalgia/protocol/maps and /radar), for loading and the radar; or none. */
  pictures?: string;
  /** Where game files are kept between joins: the browser's Cache Storage unless given (lib/game/session). */
  store?: () => Promise<ContentStore>;
  /** The engine and its packs from the page's own build, not the content host (lib/game/content/plan Builds). */
  builds?: Builds;
  /** What this client adds to the Esc menu: an invite link, Quit, where the desktop app downloads. */
  menu?: GameMenuExtras;
  /**
   * The page's host keeps the game full screen, as the desktop app's window does: the screen offers no way in or out
   * of full screen, and Esc is always the page's.
   */
  keptFullscreen?: boolean;
};

type Phase =
  | { kind: "loading" }
  | { kind: "playing" }
  /** The server is changing map mid-match: `map` is the next, once the page can tell (lib/game/mapChange). */
  | { kind: "changing"; map: string | null }
  | { kind: "failed"; message: string }
  | { kind: "ended"; message: string }
  /** Turned down for now, with Keep trying; the engine stays up. `waited`: how long a wait went on, once stopped. */
  | { kind: "full"; refusal: ServerFull; count: SlotCount | null; waited?: number }
  /** Waiting for a slot after Keep trying. */
  | { kind: "waiting"; refusal: ServerFull; count: SlotCount | null; status: WaitStatus | null };

const initial: JoinStatus = {
  stage: "engine",
  progress: { engine: 0, files: 0, map: 0, connect: 0 },
  downloaded: 0,
  toDownload: 0,
  detail: "Starting",
};

// The engine can start only once per page load, and React runs effects twice in development.
let started = false;

/** The page's storage, or null where the browser refuses it (some private windows throw on access). */
function pageStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function GameScreen({
  server,
  name,
  contentBase,
  logoSource = contentBase,
  bridge,
  exit,
  brand,
  setup,
  password: door,
  countPlayers,
  pictures,
  store,
  builds,
  menu = {},
  keptFullscreen = false,
}: Props) {
  const mod = modOf(server.mode);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | undefined>(undefined);
  const [match, setMatch] = useState<MatchLink | undefined>(undefined);
  // The same for Half-Life, whose screens are its own.
  const [suit, setSuit] = useState<SuitLink | undefined>(undefined);
  // And for Day of Defeat.
  const [front, setFront] = useState<FrontLink | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [status, setStatus] = useState(initial);
  const [paused, setPaused] = useState(false);
  // The picture as set now, from the profile's setup at join; the menu's Picture panel changes it live.
  const [picture, setPictureNow] = useState<Picture>(DEFAULT_PICTURE);
  const menuBack = useRef<(() => boolean) | null>(null);
  // How full screen ended, when it ended without our button and opened the menu: what the line under it says.
  const [left, setLeft] = useState<LeftBy | null>(null);
  const isFullscreen = useIsFullscreen();
  // Each press of the menu's Admin menu tile, for the overlay to open its admin bar.
  const [adminAsk, setAdminAsk] = useState(0);
  const pending = useRef<JoinStatus | undefined>(undefined);
  const frame = useRef(0);
  // A server with a password is asked about it first: nothing below starts until it's right.
  const { ask, submit } = useServerPassword(door);
  const allowed = ask.kind === "open";
  const serverPassword = allowed ? ask.password : undefined;
  // Who joins and how: known at once without the setup window, and on its Play with it. The join starts then.
  const [ready, setReady] = useState<Promise<JoinSetup> | undefined>(() =>
    setup || door ? undefined : Promise.resolve({ name }),
  );
  const [player, setPlayer] = useState(name);
  // Waiting out a full server: the join's clean-up for when it ends after all, the wait's Stop waiting, the chime for
  // getting in (opened on the Keep trying click, as browsers ask), and whether the player got in after a wait.
  const closeJoin = useRef<() => void>(() => {});
  const stopWait = useRef<AbortController | undefined>(undefined);
  const chime = useRef<Chime | undefined>(undefined);
  const [arrived, setArrived] = useState(false);
  const baseTitle = useRef<string | undefined>(undefined);
  // The FPS counter, from the setup window's box; Shift+F or F8 in the game turns it on and off, and that is kept.
  const [fps, setFps] = useState(false);
  const [roulette, setRoulette] = useState(true);
  const [emotes, setEmotes] = useState(true);
  // The radar, from the profile's setup at join; the menu's Radar panel changes it live.
  const [radarStyle, setRadarStyle] = useState<RadarStyle>(DEFAULT_RADAR_STYLE);
  // Tower Defence's music, kept in this browser; the menu's Music panel changes it live.
  const [music, setMusic] = useState<MusicChoice>(DEFAULT_MUSIC);
  useEffect(() => setMusic(readMusic(pageStorage())), []);
  // Half-Life's crosshair, from the profile's setup at join; the menu's Crosshair panel changes it live.
  const [suitCrosshair, setSuitCrosshair] = useState<SuitCrosshair>(DEFAULT_SUIT_CROSSHAIR);
  // The player profile playing, which keeps the FPS counter's switch.
  const chosen = useRef<string | undefined>(undefined);
  // Where a match that ends goes back to: read then, long after the join started.
  const exitTo = useRef(exit);
  exitTo.current = exit;
  // The guns the profile comes back with on CSDM servers.
  const [guns, setGuns] = useState<Loadout | null>(null);
  // The map the server is on, which changes mid-match; and the look at its state that tells the next one.
  const [map, setMap] = useState(server.map);
  const mapNow = useRef(server.map);
  const look = useRef(countPlayers);
  look.current = countPlayers;
  const mapWatch = useRef<MapWatch | undefined>(undefined);
  useEffect(() => () => mapWatch.current?.stop(), []);

  /** The steps of a map change: our loading view covers the game, its in-game screens go, and the keys wait. */
  const onMapChange = useCallback((step: MapChangeStep, target?: string) => {
    if (step === "connected") return mapWatch.current?.connected();
    if (step === "loaded") {
      setPhase({ kind: "playing" });
      canvas.current?.focus();
      return;
    }
    setPaused(false);
    setPhase({ kind: "changing", map: target ?? null });
    mapWatch.current?.stop();
    if (target) {
      mapNow.current = target;
      setMap(target);
      return;
    }
    const count = look.current;
    if (!count) return;
    mapWatch.current = watchNextMap({
      look: count,
      previous: mapNow.current,
      onMap: (next) => {
        mapNow.current = next;
        setMap(next);
        setPhase((p) => (p.kind === "changing" ? { ...p, map: next } : p));
      },
    });
  }, []);

  // Progress arrives per network chunk; the screen redraws at most once per frame.
  const onStatus = useCallback((next: JoinStatus) => {
    pending.current = next;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      if (pending.current) setStatus(pending.current);
    });
  }, []);

  /** The Couldn't join window with Keep trying, and one look at the count for its slots. */
  const showFull = useCallback(
    (refusal: ServerFull) => {
      setPhase({ kind: "full", refusal, count: null });
      countPlayers?.(new AbortController().signal).then(
        (count) => setPhase((p) => (p.kind === "full" && p.refusal === refusal ? { ...p, count } : p)),
        () => {},
      );
    },
    [countPlayers],
  );

  useEffect(() => {
    if (started || !canvas.current || !ready) return;
    started = true;
    const abort = new AbortController();
    if (bridge.kind === "host") installDownloads(contentReader(window.fetch.bind(window), contentBase), mod);
    const link = openTransport(bridge);
    closeJoin.current = () => {
      abort.abort();
      link.close();
    };
    let linked: MatchLink | undefined;
    let worn: SuitLink | undefined;
    let manned: FrontLink | undefined;
    joinServer({
      mod,
      canvas: canvas.current,
      contentBase,
      map: server.map,
      transport: link,
      setup: ready,
      adminKey: adminKey(pageStorage(), server.id),
      store,
      builds,
      signal: abort.signal,
      onStatus,
      // The engine left the match and shows its own console next. Our window covers the game at once, and the player
      // goes back to where they came from, which says why.
      onEnd: (message) => {
        if (message === WRONG_PASSWORD) door?.forget();
        flushSync(() => setPhase({ kind: "ended", message }));
        exitTo.current.onEnded?.(message);
        if (!exitTo.current.stays) window.location.assign(exitTo.current.href);
      },
      look: look.current,
      onMapChange: (step, target) => {
        if (step === "started") {
          linked?.store.update(initialState);
          worn?.reset();
          manned?.reset();
        }
        onMapChange(step, target);
      },
      onLine: process.env.NODE_ENV === "development" ? (line) => console.debug("[engine]", line) : undefined,
      onStarted: (booted, rotate) => {
        if (GAME_CLIENTS[mod].hud === "suit") {
          worn = attachSuit(booted, rotate);
          if (process.env.NODE_ENV === "development") {
            console.debug("[suit] hooked", worn?.hooked.join(" ") ?? "nothing: this client keeps its own HUD");
            (window as unknown as { __nostalgiaSuit?: SuitLink }).__nostalgiaSuit = worn;
          }
          setSuit(worn);
          return;
        }
        if (GAME_CLIENTS[mod].hud === "front") {
          manned = attachFront(booted, rotate);
          if (process.env.NODE_ENV === "development") {
            console.debug("[front] hooked", manned?.hooked.join(" ") ?? "nothing: this client keeps its own HUD");
            (window as unknown as { __nostalgiaFront?: FrontLink }).__nostalgiaFront = manned;
          }
          setFront(manned);
          return;
        }
        linked = attachMatch(booted, rotate);
        if (process.env.NODE_ENV === "development") {
          console.debug("[match] hooked", linked.hooked.join(" "));
          (window as unknown as { __nostalgiaMatch?: MatchLink }).__nostalgiaMatch = linked;
        }
        setMatch(linked);
      },
    }).then(
      (e) => {
        engine.current = e;
        setPhase({ kind: "playing" });
        canvas.current?.focus();
      },
      (error: unknown) => {
        // Full or busy: the engine and its link stay up for Keep trying.
        if (error instanceof ServerFull) return showFull(error);
        closeJoin.current();
        const message = describe(error);
        if (message === WRONG_PASSWORD) door?.forget();
        setPhase({ kind: "failed", message });
      },
    );
  }, [bridge, contentBase, door, mod, onMapChange, onStatus, ready, server.id, server.map, showFull, store, builds]);

  // The profile's admin secret and password join with it, in place of the browser's secret.
  const onPlay = (picked: PlaySetup, picture: string | null, admin: JoinAdmin, profile: string) => {
    chosen.current = profile;
    setPictureNow(picked.picture);
    setPlayer(picked.name);
    setFps(picked.fps);
    setRoulette(picked.roulette);
    setRadarStyle(picked.radar);
    setEmotes(picked.emotes);
    setSuitCrosshair(picked.suitCrosshair);
    setGuns(readGuns(pageStorage(), profile));
    setReady(
      joinSetupFor(picked, {
        mod,
        canvas: canvas.current!,
        devicePixelRatio: () => window.devicePixelRatio,
        sprayPng: () => sprayPng(logoSource, picked, picture),
      }).then(
        (joining) => ({ ...joining, admin, serverPassword }),
        () => ({ name: picked.name, admin, serverPassword }),
      ),
    );
  };

  // Who's playing was picked before the screen opened: join as that profile, once, with its setup.
  const startAs = useRef(setup?.profile);
  useEffect(() => {
    if (!allowed) return;
    if (door && !setup) setReady(Promise.resolve({ name, serverPassword }));
    const as = startAs.current;
    startAs.current = undefined;
    if (!as || !setup) return;
    const open = setup.book.open(as.id);
    if (!open) {
      setPhase({ kind: "failed", message: "That player profile is gone. Pick who's playing again." });
      return;
    }
    onPlay(
      open.setup,
      open.picture,
      { key: setup.book.adminKey(as.id), password: joinPassword(open.profile, as.password) },
      as.id,
    );
    // oxlint-disable-next-line react/exhaustive-deps -- runs once, on the first render's canvas or once let in
  }, [allowed]);

  const keepTrying = (refusal: ServerFull, count: SlotCount | null) => {
    const stop = new AbortController();
    stopWait.current = stop;
    chime.current ??= prepareChime();
    setPhase({ kind: "waiting", refusal, count, status: null });
    refusal
      .keepTrying({
        look: countPlayers,
        signal: stop.signal,
        onWait: (status) =>
          setPhase((p) =>
            p.kind === "waiting" && p.refusal === refusal ? { ...p, status, count: status.count ?? p.count } : p,
          ),
        onJoining: () => setPhase({ kind: "loading" }),
      })
      .then(
        (e) => {
          engine.current = e;
          setPhase({ kind: "playing" });
          setArrived(true);
          canvas.current?.focus();
          chime.current?.play();
        },
        (error: unknown) => {
          // Stop waiting: its button already brought the window back.
          if (stop.signal.aborted) return;
          closeJoin.current();
          setPhase({ kind: "failed", message: describe(error) });
        },
      );
  };
  const stopWaiting = useCallback(() => {
    const stop = stopWait.current;
    if (!stop || stop.signal.aborted) return;
    stop.abort(new Error("Stopped waiting for a slot."));
    setPhase((p) => {
      if (p.kind !== "waiting") return p;
      const waited = p.status ? Date.now() - p.status.since : undefined;
      return { kind: "full", refusal: p.refusal, count: p.count, waited };
    });
  }, []);

  // The tab says the page is waiting for a slot, and once in after a wait, says so until the player looks at it.
  useEffect(() => {
    const base = (baseTitle.current ??= document.title);
    if (phase.kind === "waiting") document.title = waitTitle(base, "waiting");
    else if (phase.kind === "playing" && arrived) return titleUntilSeen(document, waitTitle(base, "in"), base);
    else document.title = base;
  }, [phase.kind, arrived]);

  // Esc pauses; the engine never sees it. With our in-game screens on, their key handler does this, since Esc first
  // closes a screen of ours.
  useEffect(() => {
    if (match || suit || front) return;
    const onKey = (e: KeyboardEvent) => {
      const esc = pauseEsc(e.code, e.type, e.repeat);
      if (!esc || phase.kind !== "playing") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (esc === "toggle") toggleMenu();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [match, suit, front, phase.kind]);

  // Full screen ended without our Full screen button or Alt+Enter: by Esc where the browser keeps it, or by holding it
  // down where it doesn't. The player was after a menu, or on their way out: the menu has both, and says why.
  useEffect(() => {
    if (phase.kind !== "playing" || keptFullscreen) return;
    return pageFullscreen().onLeave((ours, locked) => {
      if (ours) return;
      setLeft(leftBy(locked));
      setPaused(true);
    });
  }, [phase.kind, keptFullscreen]);

  // The menu is clicked: the mouse comes free. Esc frees it on its own, except where the page keeps Esc. Closed, it
  // forgets how full screen ended.
  useEffect(() => {
    if (paused) freeMouse(document);
    else setLeft(null);
  }, [paused]);

  // While the first map loads, Esc never reaches the engine, where it would open the engine's own menu.
  useEffect(() => {
    if (phase.kind !== "loading" || !ready) return;
    window.addEventListener("keydown", holdEsc, { capture: true });
    window.addEventListener("keypress", holdEsc, { capture: true });
    return () => {
      window.removeEventListener("keydown", holdEsc, { capture: true });
      window.removeEventListener("keypress", holdEsc, { capture: true });
    };
  }, [phase.kind, ready]);

  // While the next map loads, key presses reach neither the engine, whose console shows under our loading view, nor us.
  useEffect(() => {
    if (phase.kind !== "changing") return;
    window.addEventListener("keydown", holdKey, { capture: true });
    window.addEventListener("keypress", holdKey, { capture: true });
    return () => {
      window.removeEventListener("keydown", holdKey, { capture: true });
      window.removeEventListener("keypress", holdKey, { capture: true });
    };
  }, [phase.kind]);

  // Esc: in one of the menu's panels it goes back to the menu's tiles; otherwise it opens or closes the menu.
  const toggleMenu = () => {
    if (menuBack.current?.()) return;
    setPaused((p) => !p);
  };
  const onPicture = (next: Picture) => {
    setPictureNow(next);
    if (engine.current) setPicture(engine.current, next);
    if (setup && chosen.current !== undefined) keepPicture(setup.book, chosen.current, next);
  };

  const onSuitCrosshair = (next: SuitCrosshair) => {
    setSuitCrosshair(next);
    if (setup && chosen.current !== undefined) keepSuitCrosshair(setup.book, chosen.current, next);
  };

  const onRadarStyle = (next: RadarStyle) => {
    setRadarStyle(next);
    if (setup && chosen.current !== undefined) keepRadarStyle(setup.book, chosen.current, next);
  };

  const onMusic = (next: MusicChoice) => {
    setMusic(next);
    keepMusic(pageStorage(), next);
  };

  const resume = useCallback(() => {
    setPaused(false);
    canvas.current?.focus();
    void canvas.current?.requestPointerLock?.();
  }, []);
  // The engine says goodbye to the server as it stops; the join's end then reports nothing.
  const leave = () => {
    stopEngine(engine.current);
    closeJoin.current();
    window.location.assign(exit.href);
  };
  const focusGame = useCallback(() => canvas.current?.focus(), []);
  // Full screen from Alt+Enter or the corner button: with the menu open, it's the way back into the game.
  const pausedNow = useRef(paused);
  pausedNow.current = paused;
  const onFullscreen = useCallback(() => (pausedNow.current ? resume() : focusGame()), [resume, focusGame]);
  // The admin bar closed: the game gets the keyboard back, and the mouse where the browser allows it (a key or a click
  // closed the bar; after Esc, the next click on the game takes it).
  const backToGame = useCallback(() => {
    canvas.current?.focus();
    void canvas.current?.requestPointerLock?.();
  }, []);
  const onFps = (on: boolean) => {
    setFps(on);
    if (setup && chosen.current !== undefined) keepFps(setup.book, chosen.current, on);
  };
  const onGuns = (picked: Loadout) => {
    setGuns(picked);
    keepGuns(pageStorage(), picked, chosen.current);
  };
  const openAdmin = () => {
    setPaused(false);
    setAdminAsk((n) => n + 1);
  };
  const onMenu = (item: MenuPick) => {
    if (item === "resume") resume();
    // One click: full screen, and the mouse back to the game.
    else if (item === "fullscreen") void pageFullscreen().enter().then(resume);
    // The menu stays, in the window.
    else if (item === "exitFullscreen") void toggleFullscreen();
    else if (item === "admin") openAdmin();
    else if (item === "unstuck") {
      match?.command("td_unstuck");
      resume();
    } else leave();
  };

  return (
    <BrandContext value={brand}>
      <div className={css.game} data-phase={phase.kind} data-mode={server.mode}>
        <canvas
          ref={canvas}
          id="canvas"
          tabIndex={0}
          aria-label={`${MODS[mod].name} on ${server.name}`}
          onContextMenu={(e) => e.preventDefault()}
        />
        {phase.kind === "playing" && match && (
          <GameOverlay
            link={match}
            serverName={server.name}
            map={map}
            radar={radarOf(map, pictures)}
            paused={paused}
            onPause={toggleMenu}
            adminAsk={adminAsk}
            onResume={backToGame}
            fps={fps}
            roulette={roulette}
            radarStyle={radarStyle}
            music={music}
            emotes={emotes ? emoteModeOf(server.mode) : null}
            onFps={onFps}
            guns={guns}
            onGuns={onGuns}
            portraits={pictures}
          />
        )}
        {phase.kind === "playing" && suit && (
          <SuitOverlay
            link={suit}
            serverName={server.name}
            map={map}
            paused={paused}
            onPause={toggleMenu}
            adminAsk={adminAsk}
            onResume={backToGame}
            fps={fps}
            onFps={onFps}
            emotes={emotes ? emoteModeOf(server.mode) : null}
            crosshair={suitCrosshair}
            pictures={pictures}
          />
        )}
        {phase.kind === "playing" && front && (
          <FrontOverlay
            link={front}
            serverName={server.name}
            map={map}
            paused={paused}
            onPause={toggleMenu}
            adminAsk={adminAsk}
            onResume={backToGame}
            fps={fps}
            onFps={onFps}
            emotes={emotes ? emoteModeOf(server.mode) : null}
            pictures={pictures}
            radarStyle={radarStyle}
          />
        )}
        {(phase.kind === "loading" || phase.kind === "full" || phase.kind === "waiting") && (
          <LoadingView
            server={server}
            status={ready ? status : null}
            name={player}
            map={map}
            leave={{ kind: "cancel", href: exit.href }}
            pictures={pictures}
            brand={brand}
          />
        )}
        {phase.kind === "changing" && (
          <LoadingView
            server={server}
            status={status}
            name={player}
            map={phase.map}
            leave={{ kind: "leave", onLeave: leave }}
            pictures={pictures}
            brand={brand}
          />
        )}
        {phase.kind === "loading" && ask.kind === "asking" && (
          <div className={`glass ${css.end}`}>
            <PasswordWindow server={server} pictures={pictures} ask={ask} exit={exit} onSubmit={submit} />
          </div>
        )}
        {phase.kind === "loading" && !ready && allowed && setup && !setup.profile && (
          <PlayStart
            server={server}
            pictures={pictures}
            book={setup.book}
            contentBase={logoSource}
            exitHref={exit.href}
            onPlay={onPlay}
          />
        )}
        {phase.kind === "playing" && paused && (
          <GameMenu
            server={server.name}
            map={map}
            fullscreen={keptFullscreen || !document.fullscreenEnabled ? null : isFullscreen}
            note={
              keptFullscreen ? null : menuNote({ fullscreen: isFullscreen, locksEsc: pageFullscreen().locksEsc, left })
            }
            extras={menu}
            leaveTo={exit.label}
            fullscreenKeys={fullscreenKeys()}
            onPick={onMenu}
            store={(match ?? suit ?? front)?.store}
            live={suit ? <SuitLive link={suit} /> : front && <FrontLive link={front} />}
            picture={picture}
            onPicture={onPicture}
            crosshair={suit && suitCrosshair}
            onCrosshair={onSuitCrosshair}
            radar={showsRadar(mod, server.mode) ? radarStyle : undefined}
            onRadar={onRadarStyle}
            music={match ? music : undefined}
            onMusic={onMusic}
            back={menuBack}
          />
        )}
        {!keptFullscreen && (phase.kind === "loading" || phase.kind === "playing" || phase.kind === "changing") && (
          <CornerButtons
            onEnter={onFullscreen}
            onMenu={phase.kind === "playing" ? () => setPaused(true) : undefined}
            hidden={paused}
          />
        )}
        {(phase.kind === "full" || phase.kind === "waiting") && (
          <div className={`glass ${css.end}`}>
            <FullServerWindow
              server={server}
              why={phase.refusal.why}
              count={phase.count}
              wait={phase.kind === "waiting" ? phase.status : undefined}
              waited={phase.kind === "full" ? phase.waited : undefined}
              exit={exit}
              onKeepTrying={() => keepTrying(phase.refusal, phase.count)}
              onStop={stopWaiting}
            />
          </div>
        )}
        {/* The game's last picture would show through the window's shade: the engine's console, after a drop. */}
        {(phase.kind === "failed" || phase.kind === "ended") && (
          <LoadingBackdrop server={server} pictures={pictures} brand={brand} />
        )}
        {(phase.kind === "failed" || phase.kind === "ended") && (
          <div className={`glass ${css.end}`}>
            <EndWindow
              kind={phase.kind}
              server={server.name}
              message={phase.message}
              exit={exit}
              onAgain={() => window.location.reload()}
            />
          </div>
        )}
      </div>
    </BrandContext>
  );
}
