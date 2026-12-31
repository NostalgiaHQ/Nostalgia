// What a Tournament has of its own (design/openarena-hud.html): both players face to face before it, the armour and mega
// health the player took until they are back, and the words of a sudden death.
import { recordOf, suddenDeath } from "@/lib/quake3/hud/duel";
import { useDuel } from "../../quake3/hud/read";
import { Dial, DialFace } from "./Dial";
import css from "./Duel.module.scss";
import { type Part, useArena } from "./read";

/** Both players show this long before the match. */
export const COUNTDOWN_S = 5;
/** The warm-up is 20 s, and the gauge the last of it. */
const WARMUP_S = 20;
const SUDDEN_S = 4;

export function Countdown(part: Part) {
  const { left, right } = useDuel(part);
  const players = useArena(part, (s) => s.players);
  const seconds = useArena(part, (s) => s.warmup) ?? 0;
  const one = (client: number | undefined, tone: "gold" | "red") => {
    const player = client === undefined ? undefined : players.get(client);
    return (
      <div className={css.one}>
        <Dial size={118} share={1} tone={tone}>
          <DialFace link={part.link} head={player?.head} />
        </Dial>
        <b>{player?.name}</b>
        <span>{player && recordOf(player)}</span>
      </div>
    );
  };
  return (
    <section className={css.countdown} aria-label="The next match">
      {one(left?.client, "gold")}
      <div role="timer" aria-label={`Starts in ${seconds}`}>
        <Dial size={128} share={seconds / WARMUP_S} tone="hot">
          <strong>{seconds}</strong>
        </Dial>
      </div>
      {one(right?.client, "red")}
    </section>
  );
}

/** What the opponent took stays theirs to know. */
export function Returning(part: Part) {
  const returning = useArena(part, (s) => s.returning);
  if (returning.length === 0) return null;
  return (
    <ul className={css.returning} aria-label="Items you took, until they are back">
      {returning.map(({ id, item, seconds }) => (
        <li key={id}>
          {item.name}
          <Dial size={40} share={1 - seconds / (item.back ?? seconds)} tone={item.kind === "armour" ? "gold" : "blue"}>
            <b>{seconds}</b>
          </Dial>
        </li>
      ))}
    </ul>
  );
}

export function SuddenDeath(part: Part) {
  const sudden = useArena(part, suddenDeath);
  if (sudden === null || sudden >= SUDDEN_S) return null;
  return (
    <div className={css.sudden} role="status">
      <b>Sudden death</b>
      <span>The next frag wins</span>
    </div>
  );
}

export function NoOpponent() {
  return (
    <div>
      <p>Waiting for an opponent</p>
      <p>
        <kbd>Esc</kbd> to copy an invite link
      </p>
    </div>
  );
}
