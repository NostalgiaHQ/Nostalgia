"use client";

// Our HUD over Quake III Arena's Free for All (design/quake3-hud.html: B Arena, kills as icons, the frag's card under
// the crosshair), in place of the game's own. Health, weapon and armour are together at the bottom, every weapon at the
// left, the race with the best other player at the top. It reads the match from the session (lib/quake3/hud) and only
// what changed draws again. Tab holds the scoreboard open and T says something.
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/shared/useStore";
import type { HudLink } from "@/lib/quake3/hud/link";
import {
  CARD_MS,
  CHAT_MS,
  FEED_MS,
  type HudState,
  NOTICE_MS,
  PICKUP_MS,
  RESPAWN_MS,
  rivalOf,
} from "@/lib/quake3/hud/match";
import { HOLDABLE_NAMES, ownDeath, placeName, POWERUP_NAMES, WEAPON_NAMES, withWhat } from "@/lib/quake3/hud/names";
import { useChatBox } from "../../game/overlay/useChatBox";
import { useHudSize } from "../../game/overlay/useHudSize";
import { useWake } from "../../game/overlay/useWake";
import css from "./Arena.module.scss";
import { ArenaBoard } from "./ArenaBoard";
import { Face } from "./Face";
import { Icon, MEDAL_NAMES, MedalIcon } from "./icons";

type Props = {
  link: HudLink;
  /** The Esc menu is open: the HUD hides, and what was being typed goes. */
  paused: boolean;
  weaponList: boolean;
  /** The page's round buttons are in the top right corner, so the kill feed starts under them. */
  corner: boolean;
  /** The chat box has the keyboard, or gives it back. */
  onTyping: (typing: boolean) => void;
  onResume: () => void;
};

type Part = { link: HudLink };
const use = <T,>({ link }: Part, select: (state: HudState) => T): T => useStore(link.store, select);

/** Whether something that came at `at` still shows, `ms` long. */
function useFresh(at: number | undefined, ms: number): boolean {
  const [now, setNow] = useState(() => Date.now());
  const fresh = at !== undefined && now - at < ms;
  useWake(fresh ? at + ms : null, setNow);
  return fresh;
}

export function ArenaHud({ link, paused, weaponList, corner, onTyping, onResume }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const phase = use({ link }, (s) => s.phase);
  const [tab, setTab] = useState(false);
  const chat = useChatBox(link.say, paused, onResume);
  const typing = chat.chat !== null;
  const board = tab || phase === "over";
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
        if (!e.repeat) open("all");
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
  }, [paused, onKey, open]);

  const alive = phase === "playing";
  return (
    <div ref={root} className={css.arena} data-corner={corner || undefined} hidden={paused}>
      {alive && <Hurt link={link} />}
      <Race link={link} />
      <Feed link={link} />
      {alive && !board && (
        <>
          <svg className={css.cross} viewBox="0 0 26 26" aria-hidden="true">
            <circle cx="13" cy="13" r="9" />
            <circle cx="13" cy="13" r="1.2" />
          </svg>
          <Target link={link} />
          {weaponList && <Rack link={link} />}
          <Card link={link} />
          <div className={css.low}>
            <Pickup link={link} />
            <Carries link={link} />
            <Deck link={link} />
          </div>
        </>
      )}
      {!board && <Notices link={link} />}
      {phase === "dead" && !board && <Death link={link} />}
      {phase === "watching" && !board && <Watching link={link} />}
      {board && <ArenaBoard link={link} />}
      <Talk link={link}>{chat.chat && <ChatBox text={chat.chat.text} onText={chat.type} />}</Talk>
    </div>
  );
}

const LOW_HEALTH = 25;
const LOW_AMMO = 5;

function Hurt(part: Part) {
  const low = use(part, (s) => s.health <= LOW_HEALTH);
  const quad = use(part, (s) => s.powerups.some(({ kind }) => kind === "quad"));
  return (
    <>
      {quad && <div className={css.quad} />}
      {low && <div className={css.hurt} />}
    </>
  );
}

const clockText = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** The player's place and score, the time, and the best of the others: who leads, or who is next behind. */
function Race(part: Part) {
  const state = use(part, (s) => s.players);
  const self = use(part, (s) => s.self);
  const plays = use(part, (s) => s.phase !== "watching");
  const score = use(part, (s) => s.score);
  const place = use(part, (s) => s.place);
  const clock = use(part, (s) => s.clock);
  const frags = use(part, (s) => s.rules?.frags ?? 0);
  const timed = use(part, (s) => (s.rules?.minutes ?? 0) > 0);
  // One value, so that the selector gives the same one while nothing changed.
  const rival = use(part, (s) => {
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
  const kills = use(part, (s) => s.kills);
  const players = use(part, (s) => s.players);
  const self = use(part, (s) => s.self);
  const [now, setNow] = useState(() => Date.now());
  const shown = kills.filter(({ at }) => now - at < FEED_MS);
  useWake(shown[0] ? shown[0].at + FEED_MS : null, setNow);
  if (shown.length === 0) return null;
  const name = (client: number) => players.get(client)?.name ?? "A player";
  return (
    <ol className={css.feed} aria-label="Kills">
      {shown.map(({ id, killer, victim, cause }) => (
        <li key={id} data-mine={killer === self ? "kill" : victim === self ? "death" : undefined}>
          {killer !== null && <span className={css.name}>{name(killer)}</span>}
          <Icon name={cause} label={cause in WEAPON_NAMES ? WEAPON_NAMES[cause as keyof typeof WEAPON_NAMES] : cause} />
          <span className={css.name}>{name(victim)}</span>
        </li>
      ))}
    </ol>
  );
}

function Target(part: Part) {
  const name = use(part, (s) => (s.target === null ? null : (s.players.get(s.target)?.name ?? null)));
  return name && <p className={css.target}>{name}</p>;
}

function Rack(part: Part) {
  const carried = use(part, (s) => s.carried);
  const held = use(part, (s) => s.weapon);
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
  const health = use(part, (s) => s.health);
  const armour = use(part, (s) => s.armour);
  const weapon = use(part, (s) => s.weapon);
  const ammo = use(part, (s) => s.carried.find((one) => one.weapon === s.weapon)?.ammo ?? 0);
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
  const pickup = use(part, (s) => s.pickup);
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
  const powerups = use(part, (s) => s.powerups);
  const holdable = use(part, (s) => s.holdable);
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

function Card(part: Part) {
  const card = use(part, (s) => s.card);
  const fresh = useFresh(card?.at, CARD_MS);
  if (!card || !fresh) return null;
  const standing = `${card.tied ? "Tied for " : ""}${placeName(card.place)}${card.tied ? "" : " place"} with ${card.score}`;
  const medal = card.medal && MEDAL_NAMES[card.medal];
  return (
    <div key={card.id} className={css.card} role="status">
      {card.medal ? <MedalIcon medal={card.medal} /> : <Icon name="skull" />}
      <p>
        <b>{card.victim ?? medal}</b>
        <span>{card.victim && medal ? `${medal}! ${standing}` : standing}</span>
      </p>
    </div>
  );
}

function Death(part: Part) {
  const death = use(part, (s) => s.death);
  const killer = use(part, (s) =>
    s.death?.killer == null ? null : (s.players.get(s.death.killer)?.name ?? "A player"),
  );
  const waits = useFresh(death?.at, RESPAWN_MS);
  const how = death && killer ? withWhat(death.cause) : null;
  return (
    <>
      <div className={css.death} role="status">
        <b>{killer ? `Fragged by ${killer}` : ownDeath(death?.cause ?? "skull", death?.own ?? false)}</b>
        {death && how && (
          <p>
            <Icon name={death.cause} /> {how}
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
  const name = use(part, (s) => (s.follows === null ? null : (s.players.get(s.follows)?.name ?? "a player")));
  return <p className={css.again}>{name ? `Watching ${name}` : "Watching"}</p>;
}

/** What the server says to everyone in the middle: a vote, the wait for the match, who joined. */
function Notices(part: Part) {
  const notice = use(part, (s) => s.notice);
  const vote = use(part, (s) => s.vote);
  const warmup = use(part, (s) => s.warmup);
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
      {warmup !== null && <p>{warmup < 0 ? "Waiting for players" : `The match starts in ${warmup}`}</p>}
      {notice && fresh && <p key={notice.id}>{notice.text}</p>}
    </div>
  );
}

function Talk({ link, children }: Part & { children: ReactNode }) {
  const lines = use({ link }, (s) => s.chat);
  const [now, setNow] = useState(() => Date.now());
  const shown = children ? lines : lines.filter(({ at }) => now - at < CHAT_MS);
  useWake(!children && shown[0] ? shown[0].at + CHAT_MS : null, setNow);
  return (
    <div className={css.talk}>
      <div role="log" aria-label="Chat">
        {shown.map(({ id, name, text }) => (
          <p key={id} data-server={name === null || undefined}>
            {name !== null && <b>{name}</b>}
            {text}
          </p>
        ))}
      </div>
      {children}
    </div>
  );
}

function ChatBox({ text, onText }: { text: string; onText: (text: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  // It keeps the focus while it shows, so a click on the game can't take the typing from it.
  const focus = () => input.current?.focus({ preventScroll: true });
  useEffect(focus, []);
  return (
    <label className={css.say}>
      <input
        ref={input}
        value={text}
        // The game's own fonts, and so its server, have only ASCII.
        onChange={(e) => onText(e.target.value.replace(/[^\x20-\x7e]/g, ""))}
        onBlur={() => setTimeout(focus)}
        aria-label="Say to everyone"
        placeholder="Say to everyone"
        maxLength={127}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="send"
      />
      <span aria-hidden="true">
        <kbd>Enter</kbd> send <kbd>Esc</kbd> cancel
      </span>
    </label>
  );
}
