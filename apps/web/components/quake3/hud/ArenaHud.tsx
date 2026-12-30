"use client";

// Our HUD over Quake III Arena's Free for All (design/quake3-hud.html: B Arena, kills as icons, the frag's card under
// the crosshair), Tournament (design/quake3-duel-hud.html: B2 On the edge, in DuelHud.tsx) and Team Deathmatch
// (design/quake3-team-hud.html: B Faces by the score, in TeamHud.tsx), which Capture the Flag builds on
// (design/quake3-ctf-hud.html: B In words, in FlagHud.tsx), in place of the game's own. Health, weapon and
// armour are together at the bottom, every weapon at the left, the race with the best other player at the top. It reads the match from the session (lib/quake3/hud) and only
// what changed draws again. Tab holds the scoreboard open and T says something.
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import type { HudLink } from "@/lib/quake3/hud/link";
import { CARD_MS, CHAT_MS, FEED_MS, NOTICE_MS, PICKUP_MS, RESPAWN_MS, rivalOf } from "@/lib/quake3/hud/match";
import { isWritten, GAME, isTeamGame, modeOf } from "@/lib/quake3/hud/servertext";
import { ownSide } from "@/lib/quake3/hud/team";
import { HOLDABLE_NAMES, ownDeath, placeName, POWERUP_NAMES, WEAPON_NAMES, withWhat } from "@/lib/quake3/hud/names";
import { fitSay } from "@/lib/shared/chatBox";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import { EmoteRow } from "../../game/emotes/EmoteRow";
import { EmoteText } from "../../game/emotes/EmoteText";
import { type OpenChatBox, useChatBox } from "../../game/overlay/useChatBox";
import { useSayInput } from "../../game/overlay/useSayInput";
import { useHudSize } from "../../game/overlay/useHudSize";
import { useWake } from "../../game/overlay/useWake";
import css from "./Arena.module.scss";
import { ArenaBoard } from "./ArenaBoard";
import { DuelBoard } from "./DuelBoard";
import { Countdown, COUNTDOWN_S, DuelStanding, DuelTop, DuelWatching, NoOpponent, Returning } from "./DuelHud";
import { Face } from "./Face";
import { HeldFlag } from "./FlagHud";
import { Icon, MEDAL_NAMES, MedalIcon } from "./icons";
import { TeamBoard } from "./TeamBoard";
import { TeamStanding, TeamTop, TeamWatching } from "./TeamHud";
import { clockText, type Part, useFresh, useHud } from "./read";

type Props = {
  link: HudLink;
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

export function ArenaHud({ link, paused, weaponList, emoticons, corner, onTyping, onResume }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const phase = useHud({ link }, (s) => s.phase);
  const [tab, setTab] = useState(false);
  const mode = useHud({ link }, (s) => modeOf(s.rules));
  const emotes = emoticons ? mode : null;
  const chat = useChatBox(link.say, paused, onResume, emotes);
  const typing = chat.chat !== null;
  const board = tab || phase === "over";
  const duel = useHud({ link }, (s) => s.rules?.type === GAME.duel);
  const team = useHud({ link }, (s) => isTeamGame(s.rules));
  const follows = useHud({ link }, (s) => s.follows !== null);
  // The countdown's card has the middle of the picture to itself.
  const counts = useHud({ link }, (s) => duel && s.warmup !== null && s.warmup > 0 && s.warmup <= COUNTDOWN_S);
  useHudSize(root);

  useEffect(() => onTyping(typing), [typing, onTyping]);
  useEffect(() => {
    link.board(board && !paused);
    return () => link.board(false);
  }, [link, board, paused]);

  // On the window before the engine, which would show scores of its own and type at the top of the picture.
  const { open, onKey } = chat;
  useEffect(() => {
    if (paused) {
      setTab(false);
      return;
    }
    const keys = (e: KeyboardEvent) => {
      if (onKey(e)) return;
      if (e.code === "Tab") {
        e.preventDefault();
        e.stopImmediatePropagation();
        setTab(e.type !== "keyup");
      } else if (
        e.type === "keydown" &&
        (e.code === "KeyT" || e.code === "KeyY") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) open(team && e.code === "KeyY" ? "team" : "all");
      }
    };
    const away = () => setTab(false);
    const kinds = ["keydown", "keypress", "keyup"] as const;
    for (const kind of kinds) window.addEventListener(kind, keys, { capture: true });
    window.addEventListener("blur", away);
    return () => {
      for (const kind of kinds) window.removeEventListener(kind, keys, { capture: true });
      window.removeEventListener("blur", away);
    };
  }, [paused, onKey, open, team]);

  const alive = phase === "playing";
  return (
    <div
      ref={root}
      className={css.arena}
      data-corner={corner || undefined}
      data-teams={team || undefined}
      hidden={paused}
    >
      {alive && <Hurt link={link} />}
      {duel ? (
        <DuelTop link={link} />
      ) : (
        <>
          {!team ? <Race link={link} /> : !board && <TeamTop link={link} />}
          <Feed link={link} />
        </>
      )}
      {duel && counts && !board && <Countdown link={link} />}
      {duel && alive && !board && <Returning link={link} />}
      {alive && !board && (
        <>
          {!counts && (
            <>
              <svg className={css.cross} viewBox="0 0 26 26" aria-hidden="true">
                <circle cx="13" cy="13" r="9" />
                <circle cx="13" cy="13" r="1.2" />
              </svg>
              <Target link={link} />
            </>
          )}
          {weaponList && <Rack link={link} />}
          <Card link={link}>{duel ? <DuelStanding link={link} /> : team ? <TeamStanding link={link} /> : null}</Card>
          <div className={css.low}>
            <Pickup link={link} />
            <Carries link={link} />
            <HeldFlag link={link} />
            <Deck link={link} />
          </div>
        </>
      )}
      {/* One who waits for a duel, or watches a team, sees what the player they follow has. */}
      {(duel || team) && phase === "watching" && !board && (
        <>
          {follows && weaponList && <Rack link={link} />}
          <div className={css.low}>
            {duel ? <DuelWatching link={link} /> : <TeamWatching link={link} />}
            {follows && <HeldFlag link={link} />}
            {follows && <Deck link={link} />}
          </div>
        </>
      )}
      {!board && !counts && <Notices link={link} duel={duel} />}
      {phase === "dead" && !board && <Death link={link} />}
      {phase === "watching" && !duel && !team && !board && <Watching link={link} />}
      {board && (duel ? <DuelBoard link={link} /> : team ? <TeamBoard link={link} /> : <ArenaBoard link={link} />)}
      <Talk link={link} emotes={emotes}>
        {chat.chat && (
          <ChatBox
            chat={chat.chat}
            emotes={emotes}
            onText={chat.type}
            toTeam={team && chat.chat.audience === "team"}
            teams={team}
          />
        )}
      </Talk>
    </div>
  );
}

const LOW_HEALTH = 25;
const LOW_AMMO = 5;

function Hurt(part: Part) {
  const low = useHud(part, (s) => s.health <= LOW_HEALTH);
  const quad = useHud(part, (s) => s.powerups.some(({ kind }) => kind === "quad"));
  return (
    <>
      {quad && <div className={css.quad} />}
      {low && <div className={css.hurt} />}
    </>
  );
}

/** The player's place and score, the time, and the best of the others: who leads, or who is next behind. */
function Race(part: Part) {
  const state = useHud(part, (s) => s.players);
  const self = useHud(part, (s) => s.self);
  const plays = useHud(part, (s) => s.phase !== "watching");
  const score = useHud(part, (s) => s.score);
  const place = useHud(part, (s) => s.place);
  const clock = useHud(part, (s) => s.clock);
  const frags = useHud(part, (s) => s.rules?.frags ?? 0);
  const timed = useHud(part, (s) => (s.rules?.minutes ?? 0) > 0);
  // One value, so that the selector gives the same one while nothing changed.
  const rival = useHud(part, (s) => {
    const found = rivalOf(s);
    return found && `${found.client ?? ""} ${found.score}`;
  });
  const [client, best] = rival?.split(" ") ?? [];
  const other = client ? state.get(Number(client)) : undefined;
  return (
    <div className={css.race}>
      {plays && (
        <div className={css.mine}>
          <Face link={part.link} head={state.get(self)?.head} />
          <span>{placeName(place)}</span>
          <b>{score}</b>
        </div>
      )}
      <div className={css.time} role="timer" aria-label={timed ? "Time left" : "Time played"}>
        <b>{clock === null ? "–:––" : clockText(clock)}</b>
        {frags > 0 && <small>first to {frags}</small>}
      </div>
      {rival && (
        <div className={css.rival}>
          <b>{best}</b>
          <span className={css.name}>{other?.name ?? "Leader"}</span>
          <Face link={part.link} head={other?.head} />
        </div>
      )}
    </div>
  );
}

function Feed(part: Part) {
  const kills = useHud(part, (s) => s.kills);
  const players = useHud(part, (s) => s.players);
  const self = useHud(part, (s) => s.self);
  const [now, setNow] = useState(() => Date.now());
  const shown = kills.filter(({ at }) => now - at < FEED_MS);
  useWake(shown[0] ? shown[0].at + FEED_MS : null, setNow);
  if (shown.length === 0) return null;
  const name = (client: number) => players.get(client)?.name ?? "A player";
  return (
    <ol className={css.feed} aria-label="Kills">
      {shown.map(({ id, killer, victim, cause }) => (
        <li key={id} data-mine={killer === self ? "kill" : victim === self ? "death" : undefined}>
          {killer !== null && (
            <span className={css.name} data-side={players.get(killer)?.side ?? undefined}>
              {name(killer)}
            </span>
          )}
          <Icon name={cause} label={cause in WEAPON_NAMES ? WEAPON_NAMES[cause as keyof typeof WEAPON_NAMES] : cause} />
          <span className={css.name} data-side={players.get(victim)?.side ?? undefined}>
            {name(victim)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Target(part: Part) {
  const name = useHud(part, (s) => (s.target === null ? null : (s.players.get(s.target)?.name ?? null)));
  const side = useHud(part, (s) => (s.target === null ? undefined : (s.players.get(s.target)?.side ?? undefined)));
  return (
    name && (
      <p className={css.target} data-side={side}>
        {name}
      </p>
    )
  );
}

function Rack(part: Part) {
  const carried = useHud(part, (s) => s.carried);
  const held = useHud(part, (s) => s.weapon);
  return (
    <ul className={css.rack} aria-label="Weapons">
      {carried.map(({ weapon, ammo }) => (
        <li
          key={weapon}
          data-kind={weapon}
          data-held={weapon === held || undefined}
          data-empty={ammo === 0 || undefined}
        >
          <Icon name={weapon} label={WEAPON_NAMES[weapon]} />
          <b>{ammo < 0 ? "∞" : ammo}</b>
        </li>
      ))}
    </ul>
  );
}

/** Both start at 100 and may go to 200, running down to 100 again: past 100 a second bar covers the first. */
const bars = (value: number) =>
  ({ "--full": `${Math.min(100, value)}%`, "--over": `${Math.min(100, Math.max(0, value - 100))}%` }) as CSSProperties;

function Deck(part: Part) {
  const health = useHud(part, (s) => s.health);
  const armour = useHud(part, (s) => s.armour);
  const weapon = useHud(part, (s) => s.weapon);
  const ammo = useHud(part, (s) => s.carried.find((one) => one.weapon === s.weapon)?.ammo ?? 0);
  return (
    <div className={css.deck}>
      <div className={css.health} data-low={health <= LOW_HEALTH || undefined} style={bars(health)}>
        <p>
          <Icon name="health" label="Health" />
          <b>{health}</b>
        </p>
        <div className={css.rail} />
      </div>
      <div className={css.ammo} data-low={(ammo >= 0 && ammo < LOW_AMMO) || undefined}>
        {weapon && <Icon name={weapon} label={WEAPON_NAMES[weapon]} />}
        <b>{ammo < 0 ? "∞" : ammo}</b>
      </div>
      <div className={css.armour} data-none={armour === 0 || undefined} style={bars(armour)}>
        <p>
          <b>{armour}</b>
          <Icon name="armour" label="Armour" />
        </p>
        <div className={css.rail} />
      </div>
    </div>
  );
}

function Pickup(part: Part) {
  const pickup = useHud(part, (s) => s.pickup);
  const fresh = useFresh(pickup?.at, PICKUP_MS);
  if (!pickup || !fresh) return null;
  return (
    <p key={pickup.id} className={css.pickup}>
      <Icon name={pickup.item.kind} />
      {pickup.item.name}
      {pickup.count > 1 && ` × ${pickup.count}`}
    </p>
  );
}

function Carries(part: Part) {
  const powerups = useHud(part, (s) => s.powerups);
  const holdable = useHud(part, (s) => s.holdable);
  if (powerups.length === 0 && !holdable) return null;
  return (
    <ul className={css.carries}>
      {powerups.map(({ kind, seconds }) => (
        <li key={kind}>
          <Icon name={kind} />
          {POWERUP_NAMES[kind]} <b>{seconds}</b>
        </li>
      ))}
      {holdable && (
        <li>
          <Icon name={holdable} />
          {HOLDABLE_NAMES[holdable]}
        </li>
      )}
    </ul>
  );
}

/** `children` says how the match stands, where a place among all players doesn't. */
function Card({ children, ...part }: Part & { children: ReactNode }) {
  const card = useHud(part, (s) => s.card);
  const fresh = useFresh(card?.at, CARD_MS);
  if (!card || !fresh) return null;
  const standing = `${card.tied ? "Tied for " : ""}${placeName(card.place)}${card.tied ? "" : " place"} with ${card.score}`;
  const medal = card.medal && MEDAL_NAMES[card.medal];
  return (
    <div key={card.id} className={css.card} role="status">
      {card.medal ? <MedalIcon medal={card.medal} /> : <Icon name="skull" />}
      <p>
        <b>{card.victim ?? (card.medal === "capture" ? "You scored!" : medal)}</b>
        <span>
          {card.victim && medal && `${medal}! `}
          {children ?? standing}
        </span>
      </p>
    </div>
  );
}

function Death(part: Part) {
  const death = useHud(part, (s) => s.death);
  const killer = useHud(part, (s) =>
    s.death?.killer == null ? null : (s.players.get(s.death.killer)?.name ?? "A player"),
  );
  const side = useHud(part, (s) =>
    s.death?.killer == null ? undefined : (s.players.get(s.death.killer)?.side ?? undefined),
  );
  const waits = useFresh(death?.at, RESPAWN_MS);
  const how = death && killer ? withWhat(death.cause) : null;
  return (
    <>
      <div className={css.death} role="status">
        <b>
          {killer ? (
            <>
              Fragged by <span data-side={side}>{killer}</span>
            </>
          ) : (
            ownDeath(death?.cause ?? "skull", death?.own ?? false)
          )}
        </b>
        {death && (how || death.lost) && (
          <p>
            {how && <Icon name={death.cause} />}
            {[how, death.lost && `You lost the ${death.lost} flag`].filter(Boolean).join(". ")}
          </p>
        )}
      </div>
      {!waits && (
        <p className={css.again}>
          <kbd>Click</kbd> to play on
        </p>
      )}
    </>
  );
}

function Watching(part: Part) {
  const name = useHud(part, (s) => (s.follows === null ? null : (s.players.get(s.follows)?.name ?? "a player")));
  return <p className={css.again}>{name ? `Watching ${name}` : "Watching"}</p>;
}

/** What the server says to everyone in the middle: a vote, the wait for the match, who joined. */
function Notices({ duel, ...part }: Part & { duel: boolean }) {
  const notice = useHud(part, (s) => s.notice);
  const vote = useHud(part, (s) => s.vote);
  const warmup = useHud(part, (s) => s.warmup);
  const fresh = useFresh(notice?.at, NOTICE_MS);
  return (
    <div className={css.notices} role="status">
      {vote && (
        <p className={css.vote}>
          Vote: <b>{vote.text}</b>
          <span>
            <kbd>F1</kbd> Yes {vote.yes}
          </span>
          <span>
            <kbd>F2</kbd> No {vote.no}
          </span>
        </p>
      )}
      {warmup !== null && warmup < 0 && (duel ? <NoOpponent /> : <p>Waiting for players</p>)}
      {warmup !== null && warmup >= 0 && <p>The match starts in {warmup}</p>}
      {notice && fresh && <p key={notice.id}>{notice.text}</p>}
    </div>
  );
}

function Talk({ link, emotes, children }: Part & { emotes: EmoteMode | null; children: ReactNode }) {
  const lines = useHud({ link }, (s) => s.chat);
  const side = useHud({ link }, ownSide);
  const [now, setNow] = useState(() => Date.now());
  const shown = children ? lines : lines.filter(({ at }) => now - at < CHAT_MS);
  useWake(!children && shown[0] ? shown[0].at + CHAT_MS : null, setNow);
  return (
    <div className={css.talk}>
      <div role="log" aria-label="Chat">
        {shown.map((line) => (
          <p key={line.id} data-server={line.name === null || undefined}>
            {line.name !== null && <b data-side={(line.team && side) || undefined}>{line.name}</b>}
            {line.place && <small>{line.place}</small>}
            <EmoteText text={line.text} emotes={isWritten(line) ? emotes : null} />
          </p>
        ))}
      </div>
      {children}
    </div>
  );
}

type ChatBoxProps = {
  chat: OpenChatBox;
  emotes: EmoteMode | null;
  onText: (text: string, caret: number) => void;
  toTeam: boolean;
  /** Tab then changes who hears it. */
  teams: boolean;
};
/** The game's own fonts, and so its server, have only ASCII. */
const asGame = (text: string) => fitSay(text.replace(/[^\x20-\x7e]/g, ""));

function ChatBox({ chat: { text, caret, row }, emotes, onText, toTeam, teams }: ChatBoxProps) {
  const { rowId, props } = useSayInput({ text, caret, row, onText, clean: asGame });
  const label = toTeam ? "Say to your team" : "Say to everyone";
  const box = (
    <label className={css.say}>
      <input {...props} aria-label={label} placeholder={label} />
      <span aria-hidden="true">
        <kbd>Enter</kbd> send <kbd>Esc</kbd> cancel
        {(teams || row) && (
          <>
            {" "}
            <kbd>Tab</kbd> {row ? "pick" : toTeam ? "everyone" : "team"}
          </>
        )}
      </span>
    </label>
  );
  return (
    <>
      {row && emotes && <EmoteRow id={rowId} row={row} mode={emotes} />}
      {box}
    </>
  );
}
