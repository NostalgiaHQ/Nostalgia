// What just happened (design/openarena-hud.html, A Dials): the kills at the upper right, the player's own frag under the
// crosshair, their death, and what the server says to everyone.
import { type ReactNode, useState } from "react";
import { isElimination } from "@/lib/openarena/hud/match";
import { flagAdvice, heldFlag, isFlagGame } from "@/lib/quake3/hud/flags";
import { CARD_MS, FEED_MS, NOTICE_MS, PICKUP_MS, RESPAWN_MS } from "@/lib/quake3/hud/match";
import { ownDeath, placeName, WEAPON_NAMES, withWhat } from "@/lib/quake3/hud/names";
import { isTeamGame, SIDE_NAMES } from "@/lib/quake3/hud/servertext";
import { leadOf } from "@/lib/quake3/hud/team";
import { useWake } from "../../game/overlay/useWake";
import { Face } from "../../quake3/hud/Face";
import { Icon, MEDAL_NAMES } from "../../quake3/hud/icons";
import { useFresh } from "../../quake3/hud/read";
import { Dial, DialFace } from "./Dial";
import css from "./Events.module.scss";
import { type Part, useArena } from "./read";

export function Feed(part: Part) {
  const kills = useArena(part, (s) => s.kills);
  const players = useArena(part, (s) => s.players);
  const self = useArena(part, (s) => s.self);
  const [now, setNow] = useState(() => Date.now());
  const shown = kills.filter(({ at }) => now - at < FEED_MS);
  useWake(shown[0] ? shown[0].at + FEED_MS : null, setNow);
  if (shown.length === 0) return null;
  const who = (client: number) => (
    <span className={css.name} data-side={players.get(client)?.side ?? undefined}>
      {players.get(client)?.name ?? "A player"}
    </span>
  );
  return (
    <ol className={css.feed} aria-label="Kills">
      {shown.map(({ id, killer, victim, cause }) => (
        <li key={id} data-mine={killer === self ? "kill" : victim === self ? "death" : undefined}>
          {killer !== null && who(killer)}
          <Icon name={cause} label={WEAPON_NAMES[cause as keyof typeof WEAPON_NAMES] ?? cause} />
          {who(victim)}
        </li>
      ))}
    </ol>
  );
}

export function Target(part: Part) {
  const name = useArena(part, (s) => (s.target === null ? null : (s.players.get(s.target)?.name ?? null)));
  const side = useArena(part, (s) => (s.target === null ? undefined : (s.players.get(s.target)?.side ?? undefined)));
  return (
    name && (
      <p className={css.target} data-side={side}>
        {name}
      </p>
    )
  );
}

export function Pickup(part: Part) {
  const pickup = useArena(part, (s) => s.pickup);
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

/** Whom the player fragged, a medal, or both. `children` says how a match stands that has no places. */
export function FragNote({ children, ...part }: Part & { children?: ReactNode }) {
  const card = useArena(part, (s) => s.card);
  const team = useArena(part, (s) => isTeamGame(s.rules));
  const rounds = useArena(part, (s) => isElimination(s.rules));
  const lead = useArena(part, leadOf);
  const head = useArena(part, (s) => [...s.players.values()].find(({ name }) => name === s.card?.victim)?.head);
  const fresh = useFresh(card?.at, CARD_MS);
  if (!card || !fresh) return null;
  const medal = card.medal && MEDAL_NAMES[card.medal];
  const place = `${card.tied ? "Tied for " : ""}${placeName(card.place)}${card.tied ? "" : " place"} with ${card.score}`;
  // A frag changes nothing in the rounds each team has won.
  const standing = children ?? (rounds ? null : team ? lead : place);
  return (
    <div key={card.id} className={css.note} role="status">
      {card.victim ? (
        <Face link={part.link} head={head} />
      ) : (
        <Icon name={card.medal === "capture" ? "flag" : "skull"} />
      )}
      <p>
        <b>{card.victim ?? (card.medal === "capture" ? "You scored!" : medal)}</b>
        <span>
          {card.victim && medal && `${medal}! `}
          {standing}
        </span>
      </p>
    </div>
  );
}

/** How long the words about a flag stay. The flag itself is by the health. */
const ADVICE_MS = 6000;
export function FlagNote(part: Part) {
  const advice = useArena(part, (s) => (isFlagGame(s.rules) ? flagAdvice(s) : null));
  const held = useArena(part, heldFlag);
  return advice && held && <Advice key={advice} side={held} text={advice} />;
}
function Advice({ side, text }: { side: "red" | "blue"; text: string }) {
  const [since] = useState(() => Date.now());
  return (
    useFresh(since, ADVICE_MS) && (
      <div className={css.note} data-side={side} role="status">
        <Icon name="flag" />
        <p>
          <b>You have the {side} flag</b>
          <span>{text}</span>
        </p>
      </div>
    )
  );
}

/** Who fragged the player and with what. The ring round their face fills while the game makes them wait. */
export function Death(part: Part) {
  const death = useArena(part, (s) => s.death);
  const players = useArena(part, (s) => s.players);
  const rounds = useArena(part, (s) => isElimination(s.rules) && s.round?.counts === null && s.round.ended === null);
  const killer = death?.killer == null ? null : (players.get(death.killer) ?? null);
  const waits = useFresh(death?.at, RESPAWN_MS);
  if (!death) return null;
  const how = killer ? withWhat(death.cause) : null;
  return (
    <div className={css.death} role="status">
      {killer && (
        <div className={css.wait}>
          <Dial size={92} share={1} tone={killer.side ?? "cream"}>
            <DialFace link={part.link} head={killer.head} />
          </Dial>
        </div>
      )}
      <div>
        <b>
          {killer ? (
            <>
              <span data-side={killer.side ?? undefined}>{killer.name}</span> fragged you
            </>
          ) : (
            ownDeath(death.cause, death.own)
          )}
        </b>
        {how && (
          <p>
            <Icon name={death.cause} />
            {how}
          </p>
        )}
        {death.lost && <p>You lost the {SIDE_NAMES[death.lost].toLowerCase()} flag</p>}
        <p data-waits={(waits && !rounds) || undefined}>
          {rounds ? (
            "You are out until the next round"
          ) : (
            <>
              <kbd>Click</kbd> to get back in
            </>
          )}
        </p>
      </div>
    </div>
  );
}

/** What the server says to everyone: a vote, the wait for the match, who joined. */
export function Notices({ alone, ...part }: Part & { alone: ReactNode }) {
  const notice = useArena(part, (s) => s.notice);
  const vote = useArena(part, (s) => s.vote);
  const warmup = useArena(part, (s) => s.warmup);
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
      {warmup !== null && (warmup < 0 ? alone : <p>The match starts in {warmup}</p>)}
      {notice && fresh && <p key={notice.id}>{notice.text}</p>}
    </div>
  );
}

/** For one who watches: whose eyes the picture is from, and how to change that. `turn` is what they wait for. */
export function Watching({ turn, ...part }: Part & { turn: ReactNode }) {
  const name = useArena(part, (s) => (s.follows === null ? null : (s.players.get(s.follows)?.name ?? "a player")));
  const team = useArena(part, (s) => isTeamGame(s.rules) && s.players.get(s.self)?.side != null);
  return (
    <div className={css.watching}>
      <b>{name ? `Watching ${name}` : "Watching"}</b>
      <p>
        <kbd>Click</kbd> {name ? (team ? "next teammate" : "next player") : "see through a player’s eyes"}
      </p>
      {turn && <p>{turn}</p>}
    </div>
  );
}
