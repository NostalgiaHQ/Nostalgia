"use client";

// Our screens over a running Day of Defeat (design/day-of-defeat.html, C "Clean"): white signs on the picture and hardly
// a plate. The scores around the map's points, the radar and the whole map with every point named, health and stamina, the weapon, the kill
// feed, chat, what is being taken, the wait to come back, the side, class and call menus, the scoreboard, and the admin
// command bar and vote kick Counter-Strike has. The game itself still draws scopes, fades and the weather. Which keys are
// ours is in lib/game/dod/keys.
import { useCallback, useEffect, useRef, useState } from "react";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import type { FrontLink } from "@/lib/game/dod/attach";
import { isSide, RANDOM_CLASS } from "@/lib/game/dod/classes";
import { HIDE } from "@/lib/game/dod/client";
import { type FrontKeys, type FrontMenu, pickIn, routeFrontKey } from "@/lib/game/dod/keys";
import { nextReach, REACHES, type Reach } from "@/lib/game/dod/radar";
import { alive as isAlive, FRONT_BAR, sideName } from "@/lib/game/dod/state";
import { freeMouse } from "@/lib/game/engine/pointerLock";
import { pauseEsc } from "@/lib/game/match/keys";
import { holdScoreButton } from "@/lib/game/match/scoreButton";
import { closeMenu } from "@/lib/game/match/state";
import { useMatch, useStore } from "@/lib/game/match/useMatch";
import type { RadarStyle } from "@/lib/game/setup/radarStyle";
import { isConsoleKey } from "@/lib/shared/keys";
import { AdminBar } from "../overlay/AdminBar";
import { AdminHintCard } from "../overlay/AdminHint";
import { AnnounceFlash, Announcer } from "../overlay/Announcer";
import { Chat } from "../overlay/Chat";
import { FpsNote, FpsTag, type FpsToggle } from "../overlay/FpsCounter";
import { TextMenu } from "../overlay/Menus";
import { NextMap } from "../overlay/NextMap";
import { useAdminBar } from "../overlay/useAdminBar";
import { useChatBox } from "../overlay/useChatBox";
import { useHudSize } from "../overlay/useHudSize";
import { useMe } from "../overlay/useMe";
import { VoteKick } from "../overlay/VoteKick";
import { FrontBoard, FrontWon } from "./FrontBoard";
import { AimedAt, AtWork, FrontAim } from "./FrontCentre";
import { FrontDead } from "./FrontDead";
import { FrontFeed } from "./FrontFeed";
import { FrontArms, FrontVitals } from "./FrontKit";
import { useSheet, WholeMap } from "./FrontMap";
import { FrontMenuView } from "./FrontMenus";
import { FrontRadar } from "./FrontRadar";
import { FrontTop } from "./FrontTop";
import overlay from "../overlay/Overlay.module.scss";
import css from "./Front.module.scss";

type Props = {
  link: FrontLink;
  serverName: string;
  map: string;
  paused: boolean;
  onPause: () => void;
  /** Counts the Esc menu's Admin menu presses: each one opens the admin bar. */
  adminAsk: number;
  /** Gives the game the keyboard and the mouse back, as a menu or the admin bar closes. */
  onResume: () => void;
  /** The FPS counter is on. */
  fps: boolean;
  onFps: (on: boolean) => void;
  /** Whose pictures the chat's emoticons show as; null for a player who has them off. */
  emotes: EmoteMode | null;
  /** The page's pictures folder, for the maps from above and the next map's. */
  pictures?: string;
  /** The radar's size and shape: the play setup's, or as the Esc menu changes them. */
  radarStyle: RadarStyle;
};

/** Often enough that the crosshair follows the weapon. */
const LOOK_MS = 50;

function useLook(link: Pick<FrontLink, "look">): void {
  useEffect(() => {
    const timer = setInterval(() => link.look(), LOOK_MS);
    return () => clearInterval(timer);
  }, [link]);
}

export function FrontOverlay(props: Props) {
  const { link, serverName, map, paused, onPause, adminAsk, onResume, fps, onFps, emotes, pictures, radarStyle } =
    props;
  const { store, front } = link;
  const me = useMe(link);
  useLook(link);
  const root = useRef<HTMLDivElement>(null);
  useHudSize(root);

  const menu = useMatch(store, (s) => s.menu);
  const asks = useStore(front, (f) => f.asks);
  const over = useStore(front, (f) => f.numbers.intermission);
  const hidden = useStore(front, (f) => (f.numbers.hidden & HIDE.all) !== 0 || f.numbers.cutscene);
  const scoped = useStore(front, (f) => f.numbers.scoped);
  const team = useStore(front, (f) => f.numbers.team);
  const won = useStore(front, (f) => f.won);
  const realism = useStore(front, (f) => f.realism);
  const health = useMatch(store, (s) => s.hud.health > 0);
  const alive = useStore(front, (f) => isAlive(store.get(), f)) && health;
  const role = useMatch(store, (s) => s.admin?.role ?? null);
  const voteReady = useMatch(store, (s) => s.voteKick?.state === "ready");

  const [held, setHeld] = useState(false);
  const scores = held || over;
  const [open, setOpen] = useState<FrontMenu | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [reach, setReach] = useState<Reach>(REACHES[0]);
  const sheet = useSheet(link, map, pictures);
  const [fpsToggle, setFpsToggle] = useState<FpsToggle | null>(null);
  const admin = useAdminBar({ link, adminAsk, game: FRONT_BAR, onOpen: () => setHeld(false), onResume });
  const chat = useChatBox(link.command, paused, onResume, emotes);

  // The server opens the side and class menus, and can again with other classes full.
  useEffect(() => {
    if (!asks) return;
    setOpen(asks);
    setMapOpen(false);
  }, [asks]);
  const close = useCallback(() => {
    setOpen(null);
    front.update((f) => (f.asks ? { ...f, asks: null } : f));
  }, [front]);
  // Calls are for the living; a map that is over has nothing to choose.
  useEffect(() => {
    if (over || (!alive && open?.kind === "voice")) close();
  }, [over, alive, open, close]);
  // The side and the class can be clicked: the mouse comes free for them, and goes back to the game after.
  const clicked = open !== null && open.kind !== "voice";
  const wasClicked = useRef(false);
  useEffect(() => {
    if (clicked) freeMouse(document);
    else if (wasClicked.current && !paused) onResume();
    wasClicked.current = clicked;
    // oxlint-disable-next-line react/exhaustive-deps -- as the menu opens or closes, not as the page pauses
  }, [clicked]);

  // The key handler reads the latest of everything through this, and is registered once.
  const now = useRef({ keys: {} as FrontKeys, paused, onPause, fps, onFps, admin, chat });
  now.current = {
    keys: { menu, front: open, admin: role, voteKick: voteReady && (!alive || scores), alive, mapOpen },
    paused,
    onPause,
    fps,
    onFps,
    admin,
    chat,
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const at = now.current;
      const keep = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      // The game's console never opens: its key reaches the game in no state, and only its press does anything here.
      const code = isConsoleKey(e.code, e.key) ? "Backquote" : e.code;
      if (code === "Backquote" && (e.type !== "keydown" || at.paused)) return keep();
      if (at.paused) {
        const esc = pauseEsc(e.code, e.type, e.repeat);
        if (esc) keep();
        if (esc === "toggle") at.onPause();
        return;
      }
      if (at.admin.onKey(e, code) || at.chat.onKey(e) || e.type === "keypress") return;
      const result = routeFrontKey(code, e.type === "keydown", at.keys, e.shiftKey);
      if (!result.take) return;
      keep();
      if (e.repeat && e.code !== "Tab") return;
      if (result.scoreboard !== undefined) setHeld(result.scoreboard);
      if (result.closeMenu) store.update(closeMenu);
      if (result.front === null) close();
      else if (result.front) setOpen(result.front);
      if (result.map === "toggle") setMapOpen((on) => !on);
      if (result.map === "close") setMapOpen(false);
      if (result.map === "zoom") setReach(nextReach);
      for (const command of result.commands ?? []) link.command(command);
      if (result.pause) at.onPause();
      if (result.admin) at.admin.open();
      if (result.chat) {
        at.chat.open(result.chat);
        setHeld(false);
      }
      if (result.fps) {
        at.onFps(!at.fps);
        setFpsToggle({ on: !at.fps, at: Date.now() });
      }
    };
    const onBlur = () => setHeld(false);
    const types = ["keydown", "keypress", "keyup"] as const;
    for (const type of types) window.addEventListener(type, onKey, { capture: true });
    window.addEventListener("blur", onBlur);
    return () => {
      for (const type of types) window.removeEventListener(type, onKey, { capture: true });
      window.removeEventListener("blur", onBlur);
    };
  }, [link, store, close]);

  // While the scoreboard shows, the game holds its score button, so the server sends everyone's pings.
  useEffect(() => (scores ? holdScoreButton((text) => link.command(text)) : undefined), [scores, link]);

  // A plugin menu with a time limit closes itself.
  useEffect(() => {
    if (menu?.kind !== "text" || menu.closesAt === null) return;
    const timer = setTimeout(() => store.update(closeMenu), Math.max(0, menu.closesAt - Date.now()));
    return () => clearTimeout(timer);
  }, [menu, store]);

  const pickPlugins = (key: number) => {
    const result = routeFrontKey(key === 10 ? "Digit0" : `Digit${key}`, true, now.current.keys);
    if (result.closeMenu) store.update(closeMenu);
    for (const command of result.commands ?? []) link.command(command);
  };
  const pick = (key: number) => {
    const commands = open && pickIn(open, key);
    if (!commands) return;
    close();
    for (const command of commands) link.command(command);
  };
  const random = () => {
    close();
    link.command(RANDOM_CLASS);
  };

  const pane = scores || clicked;
  const down = !alive && !over;

  return (
    <div ref={root} className={`${overlay.overlay} ${css.front}`} data-down={(down && isSide(team)) || undefined}>
      {!hidden && (
        <div className={overlay.hud}>
          {down && isSide(team) && <i className={css.grey} aria-hidden="true" />}
          {!pane && <FrontTop link={link} />}
          <AnnounceFlash store={store} />
          <div className={`${overlay.band} ${overlay.bandLow} ${css.band}`}>
            {won && !pane && <FrontWon link={link} won={won} me={me} />}
            <NextMap store={store} base={pictures} />
            <FpsNote toggle={fpsToggle} />
            {!pane && <Announcer store={store} players={link.players} />}
          </div>
          <div className={overlay.topLeft}>{fps && <FpsTag frames={link.frames} />}</div>
          {!pane && (
            <div className={css.right}>
              {isSide(team) && !mapOpen && !realism && (
                <FrontRadar link={link} sheet={sheet} look={radarStyle} reach={reach} />
              )}
              <FrontFeed link={link} me={me} />
            </div>
          )}
          <div className={`${overlay.corner} ${css.corner}`}>
            {/* A menu covers most of each line, so only a box the player opened shows beside one. */}
            {(!clicked || chat.chat) && (
              <Chat
                store={store}
                box={chat.chat && { ...chat.chat, team: sideName(team), onText: chat.type }}
                emotes={emotes}
              />
            )}
            {alive && !clicked && <FrontVitals link={link} />}
          </div>
          {alive && !pane && !scoped && !mapOpen && !realism && <FrontAim link={link} />}
          {alive && !pane && !mapOpen && (
            <div className={css.centre}>
              <AimedAt link={link} />
              <AtWork link={link} />
            </div>
          )}
          {alive && !pane && <FrontArms link={link} />}
          {down && !pane && !mapOpen && !won && <FrontDead link={link} />}
          {down && !pane && (
            <div className={css.vote}>
              <VoteKick store={store} command={link.command} />
            </div>
          )}
          {down && role !== null && role !== "none" && !admin.bar.open && <AdminHintCard onOpen={admin.open} />}
          {mapOpen && !pane && <WholeMap link={link} map={map} sheet={sheet} />}
        </div>
      )}
      {open && !scores && <FrontMenuView link={link} menu={open} map={map} sheet={sheet} pick={pick} random={random} />}
      {menu?.kind === "text" && <TextMenu menu={menu.menu} keys={menu.keys} pick={pickPlugins} />}
      {scores && <FrontBoard link={link} serverName={serverName} map={map} />}
      {admin.bar.open && (
        <AdminBar store={store} players={link.players} bar={admin.bar} game={FRONT_BAR} onStep={admin.step} />
      )}
    </div>
  );
}
