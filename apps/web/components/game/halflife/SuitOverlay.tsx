"use client";

// Our screens over a running Half-Life, in the hazard suit's amber (design/half-life-hud.html, option C): the dials,
// weapon strip, clock, kill feed and chat, the scoreboard (Tab), plugin menus, and the admin command bar and vote kick
// Counter-Strike has (lib/game/match). The game itself still draws where a hit came from, what hurts, and the server's
// own texts. Which keys are ours is in lib/game/halflife/keys.
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlayerSource } from "@/lib/game/engine/players";
import type { SuitLink } from "@/lib/game/halflife/attach";
import { HIDE } from "@/lib/game/halflife/client";
import { carriedBy } from "@/lib/game/halflife/flags";
import { routeSuitKey, type SuitKeys } from "@/lib/game/halflife/keys";
import { alive as isAlive, flagTeamOf, sideOf, type Suit, suitBar } from "@/lib/game/halflife/state";
import { pauseEsc } from "@/lib/game/match/keys";
import { isConsoleKey } from "@/lib/shared/keys";
import { holdScoreButton } from "@/lib/game/match/scoreButton";
import { closeMenu } from "@/lib/game/match/state";
import type { Store } from "@/lib/game/match/store";
import { useMatch, useStore } from "@/lib/game/match/useMatch";
import type { SuitCrosshair } from "@/lib/game/setup/suitCrosshair";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import { AdminBar } from "../overlay/AdminBar";
import { AdminHintCard } from "../overlay/AdminHint";
import { AnnounceFlash, Announcer } from "../overlay/Announcer";
import { Chat } from "../overlay/Chat";
import { FpsNote, FpsTag, type FpsToggle } from "../overlay/FpsCounter";
import { KillFeed } from "../overlay/KillFeed";
import { TextMenu } from "../overlay/Menus";
import { NextMap } from "../overlay/NextMap";
import { StatusLine } from "../overlay/StatusLine";
import { useAdminBar } from "../overlay/useAdminBar";
import { useChatBox } from "../overlay/useChatBox";
import { useHudSize } from "../overlay/useHudSize";
import { useMe } from "../overlay/useMe";
import { VoteKick } from "../overlay/VoteKick";
import { CannonRing } from "./SuitCannon";
import { SuitAim, useOwnCrosshair } from "./SuitAim";
import { SuitBoard, SuitClock } from "./SuitBoard";
import { Ammunition, Vitals } from "./SuitDials";
import { Carrying, FlagLine, FlagSays } from "./SuitFlags";
import { RoundLamps, RoundSays } from "./SuitRound";
import { Pickups, WeaponStrip } from "./SuitWeapons";
import { useLook } from "./useLook";
import overlay from "../overlay/Overlay.module.scss";
import css from "./Suit.module.scss";

type Props = {
  link: SuitLink;
  serverName: string;
  map: string;
  paused: boolean;
  onPause: () => void;
  /** Counts the Esc menu's Admin menu presses: each one opens the admin bar. */
  adminAsk: number;
  /** Gives the game the keyboard and the mouse back, as the admin bar closes. */
  onResume: () => void;
  /** The FPS counter is on. */
  fps: boolean;
  onFps: (on: boolean) => void;
  /** Whose pictures the chat's emoticons show as; null for a player who has them off. */
  emotes: EmoteMode | null;
  crosshair: SuitCrosshair;
  /** The page's pictures folder, for the next map's. */
  pictures?: string;
};

/** What the bottom of the screen says while we have no body: whom we watch, or how to come back. */
function Watching({ suit, players }: { suit: Store<Suit>; players: PlayerSource | undefined }) {
  const observing = useStore(suit, (s) => s.numbers.observing !== 0);
  const watched = useStore(suit, (s) => s.numbers.watched);
  const rounds = useStore(suit, (s) => s.round !== null);
  const name = observing && watched ? players?.read().find((p) => p.index === watched)?.name : undefined;
  return (
    <span className={overlay.watchLabel} role="status">
      {name ? (
        <>
          <small>Watching</small>
          <span className={overlay.watchName}>{name}</span>
        </>
      ) : observing ? (
        "Spectating"
      ) : (
        <>{rounds ? "Out until the next round" : "Press fire to come back"}</>
      )}
    </span>
  );
}

export function SuitOverlay(props: Props) {
  const { link, serverName, map, paused, onPause, adminAsk, onResume, fps, onFps, emotes, crosshair, pictures } = props;
  const { store, suit } = link;
  const me = useMe(link);
  useLook(link);
  useOwnCrosshair(link.command);
  const root = useRef<HTMLDivElement>(null);
  useHudSize(root);

  const menu = useMatch(store, (s) => s.menu);
  const teamplay = useStore(suit, (s) => s.numbers.teamplay);
  const rounds = useStore(suit, (s) => s.round !== null);
  const flags = useStore(suit, (s) => s.flags !== null);
  const carrying = useStore(suit, (s) => carriedBy(s.flags, me) !== null);
  const over = useStore(suit, (s) => s.numbers.intermission);
  const hidden = useStore(suit, (s) => (s.numbers.hidden & HIDE.all) !== 0);
  const health = useMatch(store, (s) => s.hud.health > 0);
  const alive = useStore(suit, (s) => isAlive(store.get(), s)) && health;
  const team = useStore(suit, (s) => (me === null ? null : sideOf(s, me)));
  const role = useMatch(store, (s) => s.admin?.role ?? null);
  const voteReady = useMatch(store, (s) => s.voteKick?.state === "ready");

  const teams = useStore(suit, (s) => s.teams);
  const game = useMemo(() => suitBar(teamplay ? teams : []), [teams, teamplay]);

  const [held, setHeld] = useState(false);
  const scores = held || over;
  const [fpsToggle, setFpsToggle] = useState<FpsToggle | null>(null);
  const admin = useAdminBar({ link, adminAsk, game, onOpen: () => setHeld(false), onResume });
  const chat = useChatBox(link.command, paused, onResume, emotes);

  // The key handler reads the latest of everything through this, and is registered once.
  const now = useRef({ keys: {} as SuitKeys, paused, onPause, fps, onFps, admin, chat });
  now.current = {
    keys: { menu, admin: role, voteKick: voteReady && (!alive || scores), carrying },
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
      const result = routeSuitKey(code, e.type === "keydown", at.keys, e.shiftKey);
      if (!result.take) return;
      keep();
      if (e.repeat && e.code !== "Tab") return;
      if (result.scoreboard !== undefined) setHeld(result.scoreboard);
      if (result.closeMenu) store.update(closeMenu);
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
  }, [link, store]);

  // While the scoreboard shows, the game holds its score button, so the server sends everyone's pings.
  useEffect(() => (scores ? holdScoreButton((text) => link.command(text)) : undefined), [scores, link]);

  // A plugin menu with a time limit closes itself.
  useEffect(() => {
    if (menu?.kind !== "text" || menu.closesAt === null) return;
    const close = setTimeout(() => store.update(closeMenu), Math.max(0, menu.closesAt - Date.now()));
    return () => clearTimeout(close);
  }, [menu, store]);

  const pick = (key: number) => {
    const result = routeSuitKey(key === 10 ? "Digit0" : `Digit${key}`, true, now.current.keys);
    if (result.closeMenu) store.update(closeMenu);
    for (const command of result.commands ?? []) link.command(command);
  };
  const down = !alive && !over;

  return (
    <div
      ref={root}
      className={`${overlay.overlay} ${css.suit}`}
      data-teams={teamplay || undefined}
      data-flags={flags || undefined}
      data-carrying={carrying || undefined}
    >
      {!hidden && (
        <div className={overlay.hud}>
          <SuitClock store={store} suit={suit} players={link.players} />
          <RoundLamps suit={suit} me={me} />
          <FlagLine suit={suit} players={link.players} />
          <AnnounceFlash store={store} />
          <div className={`${overlay.band} ${overlay.bandLow} ${rounds || flags ? css.bandUnder : ""}`}>
            {!scores && <RoundSays store={store} suit={suit} players={link.players} me={me} />}
            {!scores && <FlagSays suit={suit} players={link.players} me={me} team={flagTeamOf(team)} />}
            <NextMap store={store} base={pictures} />
            <FpsNote toggle={fpsToggle} />
            <Announcer store={store} players={link.players} />
          </div>
          <div className={overlay.topLeft}>{fps && <FpsTag frames={link.frames} />}</div>
          <div className={css.feed}>
            <KillFeed store={store} me={me} players={link.players} pictures={link} teams={teamplay} />
          </div>
          <div className={overlay.corner}>
            <Chat store={store} box={chat.chat && { ...chat.chat, team, onText: chat.type }} emotes={emotes} />
            <StatusLine store={store} players={link.players} />
            {alive && <Vitals store={store} suit={suit} />}
          </div>
          {alive && !scores && <SuitAim suit={suit} settings={crosshair} />}
          {alive && !scores && <CannonRing suit={suit} />}
          {alive && !scores && <Carrying suit={suit} me={me} />}
          {alive && <WeaponStrip suit={suit} pictures={link} />}
          {alive && (
            <div className={css.right}>
              {!scores && <Pickups suit={suit} />}
              <Ammunition suit={suit} />
            </div>
          )}
          {down && (
            <div className={overlay.watching}>
              <Watching suit={suit} players={link.players} />
              {!scores && <VoteKick store={store} command={link.command} voters="server" />}
            </div>
          )}
          {down && role !== null && role !== "none" && !admin.bar.open && <AdminHintCard onOpen={admin.open} />}
        </div>
      )}
      {menu?.kind === "text" && <TextMenu menu={menu.menu} keys={menu.keys} pick={pick} />}
      {scores && (
        <SuitBoard
          store={store}
          suit={suit}
          players={link.players}
          serverName={serverName}
          map={map}
          command={link.command}
        />
      )}
      {admin.bar.open && (
        <AdminBar store={store} players={link.players} bar={admin.bar} game={game} onStep={admin.step} />
      )}
    </div>
  );
}
