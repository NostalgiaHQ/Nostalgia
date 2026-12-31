"use client";

// Our HUD over OpenArena, in place of the game's own: A Dials with 1 Faces and 1 Round the clock (design/openarena-hud.html),
// in all five modes. Gauges in the lower corners have the player's health and shots, and the ones along the top have
// everyone else. It reads the match from the session (lib/openarena/hud) and only what changed draws again. Tab holds
// the scoreboard open, T says something, and Y to the team.
import { type ReactNode, useRef } from "react";
import { GAME, isElimination, modeOf } from "@/lib/openarena/hud/match";
import { standingOf, turnOf } from "@/lib/quake3/hud/duel";
import { isTeamGame } from "@/lib/quake3/hud/servertext";
import { useHudSize } from "../../game/overlay/useHudSize";
import { useDuel } from "../../quake3/hud/read";
import { Talk } from "../../quake3/hud/Talk";
import { useHudKeys } from "../../quake3/hud/useHudKeys";
import { DuelBoard, RaceBoard, TeamsBoard } from "./Boards";
import css from "./Dials.module.scss";
import { Countdown, COUNTDOWN_S, NoOpponent, Returning, SuddenDeath } from "./Duel";
import { Death, Feed, FlagNote, FragNote, Notices, Pickup, Target, Watching } from "./Events";
import { LOW_HEALTH } from "./levels";
import { type ArenaLink, type Part, useArena } from "./read";
import { RoundCount, RoundWords } from "./Rounds";
import { DuelTop, RaceTop, TeamsTop } from "./Top";
import { Carries, Gun, Rack, Vitals } from "./Vitals";

export type DialsHudProps = {
  link: ArenaLink;
  /** The Esc menu is open: the HUD hides, and what was being typed goes. */
  paused: boolean;
  weaponList: boolean;
  /** Emoticons in the chat show as pictures. */
  emoticons: boolean;
  /** The page's round buttons are in the top right corner, so the kill feed starts under them. */
  corner: boolean;
  /** The chat box has the keyboard, or gives it back. */
  onTyping: (typing: boolean) => void;
  onResume: () => void;
};

export function DialsHud({ link, paused, weaponList, emoticons, corner, onTyping, onResume }: DialsHudProps) {
  const root = useRef<HTMLDivElement>(null);
  const part: Part = { link };
  const phase = useArena(part, (s) => s.phase);
  const mode = useArena(part, (s) => modeOf(s.rules));
  const duel = useArena(part, (s) => s.rules?.type === GAME.duel);
  const team = useArena(part, (s) => isTeamGame(s.rules));
  const rounds = useArena(part, (s) => isElimination(s.rules));
  const follows = useArena(part, (s) => s.follows !== null);
  // Before a Tournament both players have the middle of the picture to themselves.
  const counts = useArena(part, (s) => duel && s.warmup !== null && s.warmup > 0 && s.warmup <= COUNTDOWN_S);
  const emotes = emoticons ? mode : null;
  const { chat, board } = useHudKeys({ link, paused, team, over: phase === "over", emotes, onTyping, onResume });
  useHudSize(root);

  const alive = phase === "playing";
  /** Whose health and weapon there are to show: the player's, or those of the one they watch. */
  const seen = !board && (alive || (phase === "watching" && follows));
  const boards: ReactNode = duel ? <DuelBoard {...part} /> : team ? <TeamsBoard {...part} /> : <RaceBoard {...part} />;
  return (
    <div
      ref={root}
      className={css.dials}
      data-corner={corner || undefined}
      data-board={board || undefined}
      hidden={paused}
    >
      {alive && <Hurt {...part} />}
      {phase === "dead" && <div className={css.gone} />}
      {duel ? <DuelTop {...part} /> : team ? <TeamsTop {...part} /> : <RaceTop {...part} />}
      {duel ? alive && !board && <Returning {...part} /> : phase !== "over" && <Feed {...part} />}
      {alive && !board && !counts && (
        <>
          <svg className={css.cross} viewBox="0 0 26 26" aria-hidden="true">
            <circle cx="13" cy="13" r="8" />
            <path d="M13 1v6M13 19v6M1 13h6M19 13h6" />
          </svg>
          <Target {...part} />
          <Pickup {...part} />
        </>
      )}
      {(seen || (phase === "dead" && !board)) && <Vitals {...part} />}
      {seen && (
        <>
          <Carries {...part} />
          <Gun {...part} />
          {weaponList && <Rack {...part} />}
        </>
      )}
      {!board && counts && <Countdown {...part} />}
      {!board && !counts && <Notices {...part} alone={duel ? <NoOpponent /> : <p>Waiting for players</p>} />}
      {!board && rounds && <RoundCount {...part} />}
      {!board && !counts && phase !== "dead" && (
        <div className={css.news}>
          {duel && <SuddenDeath {...part} />}
          {rounds && <RoundWords {...part} />}
          {alive && (
            <>
              <FragNote {...part}>{duel ? <DuelStanding {...part} /> : undefined}</FragNote>
              <FlagNote {...part} />
            </>
          )}
        </div>
      )}
      {!board && phase === "dead" && <Death {...part} />}
      {!board && phase === "watching" && (
        <Watching {...part} turn={duel ? <Turn {...part} /> : rounds ? <Out {...part} /> : null} />
      )}
      {board && boards}
      <div className={css.talk}>
        <Talk link={link} emotes={emotes} chat={chat} team={team} />
      </div>
    </div>
  );
}

function Hurt(part: Part) {
  const low = useArena(part, (s) => s.health <= LOW_HEALTH);
  const quad = useArena(part, (s) => s.powerups.some(({ kind }) => kind === "quad"));
  return (
    <>
      {quad && <div className={css.quad} />}
      {low && <div className={css.hurt} />}
    </>
  );
}

/** How the match stands, under the name of whom the player fragged. */
function DuelStanding(part: Part) {
  const duel = useDuel(part);
  const players = useArena(part, (s) => s.players);
  const name = (client: number | undefined) =>
    (client === undefined ? undefined : players.get(client)?.name) ?? "A player";
  return <>{standingOf(duel, name(duel.left?.client), name(duel.right?.client), true)}</>;
}

const Turn = (part: Part) => <>{useArena(part, turnOf)}</>;
/** One on a team who watches is out of this round. */
const Out = (part: Part) => (
  <>{useArena(part, (s) => s.players.get(s.self)?.side != null) && "You are back in the next round"}</>
);
