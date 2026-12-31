// Wounded on the ground: who did it, the nearest medic, and when one would be back by giving up.
import { classOf } from "./classes";
import { type Match, ownSide, playerOf } from "./match";
import { distance, isWounded, metres } from "./numbers";
import { asWeapon, whoView } from "./pieces";
import type { DownView } from "./view";
import { meansOf } from "./weapons";

/** A medic further away than this will not come in time. In the game's units: 45 metres. */
const REACH = 1770;
const TAP_OUT = { may: 1, lives: 2 } as const;

/** The words the feed says of somebody, said to the player. */
const toYou = (words: string): string => words.replace("themselves", "yourself").replace(/^was /, "were ");

/** The nearest medic of the side who stands. */
export function nearestMedic(state: Match): DownView["medic"] {
  const n = state.numbers;
  if (!n) return null;
  const own = n.team;
  const [near] = state.marks.mates
    .filter(({ client, team, state: now, placed }) => {
      return team === own && now === "up" && placed && playerOf(state, client)?.cls === "medic";
    })
    .map((mate) => ({ name: playerOf(state, mate.client)?.name ?? "", far: distance(mate, n) }))
    .toSorted((a, b) => a.far - b.far);
  return near && near.far <= REACH ? { name: near.name, metres: metres(near.far) } : null;
}

export function downView(state: Match): DownView | null {
  const n = state.numbers;
  if (!n || !isWounded(n)) return null;
  const side = ownSide(state);
  const by = n.killer === n.self ? null : whoView(state, n.killer);
  const how = meansOf(n.killedBy);
  const wave = side === "axis" ? n.reinfAxis : n.reinfAllies;
  const lives = n.livesLeft < 0 ? null : n.livesLeft;
  return {
    by,
    weapon: asWeapon(0, how),
    words: by ? how.did : toYou(how.words),
    medic: classOf(n.class) === null ? null : nearestMedic(state),
    wave: wave < 0 ? null : wave,
    lives,
    giveUp: lives === 0 ? "never" : n.tapOut === TAP_OUT.lives ? "hold" : n.tapOut === TAP_OUT.may ? "press" : "wait",
  };
}
