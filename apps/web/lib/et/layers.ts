// What is open over the game besides the Esc menu, which is the page's (components/shared/useGameScreen.ts): which key
// opens what, which of it has the keys and the mouse, and what comes and goes by itself. Pure, so it is unit tested; what
// hears the keys is components/et/useLayers.ts. The chat box and the answers to a question (T, Y, U, F1, F2) are the
// HUD's own (components/et/hud/useHudKeys.ts).
import { type Match, ownSide } from "./hud/match";
import { isOver, isWaiting } from "./hud/numbers";
import type { DownView, JoinStep, Picks } from "./hud/view";
import { voteState } from "./hud/votes";
import { PAGE_KEYS } from "./keys";
import { menuKey, nameAt } from "./menus/keys";

export type ListLayer = "voice" | "fireteam" | "vote";
/** One at a time. */
export type Layer =
  /** The questions of joining, from this one on; null: from the first that matters. They have the keys and the mouse. */
  | { is: "join"; step: JoinStep | null }
  /** A list beside the crosshair. One plays on, and it takes its own keys only. */
  | { is: "list"; list: ListLayer }
  /** The large map and the scores. held: while the key is down, and otherwise until it is pressed again. */
  | { is: "chart" | "scores"; held: boolean };

export interface Layers {
  open: Layer | null;
  /** The player chose to watch, so they aren't asked to join. */
  watches: boolean;
}
export const NO_LAYERS: Layers = { open: null, watches: false };

/** What of the match the layers go by. */
export interface Facts {
  /** The player is in a match, and the game has told how they are. */
  known: boolean;
  /** On a side. */
  plays: boolean;
  /** For the next start of their side. */
  waits: boolean;
  /** The match is over, and its end is on the screen. */
  over: boolean;
  /** They may call a vote. */
  votes: boolean;
}
export const NOWHERE: Facts = { known: false, plays: false, waits: false, over: false, votes: false };
export const factsOf = (state: Match): Facts => {
  const { numbers } = state;
  if (!numbers) return NOWHERE;
  const over = isOver(numbers);
  const plays = ownSide(state) !== null;
  return { known: true, plays, waits: plays && !over && isWaiting(numbers), over, votes: voteState(state) === "now" };
};

const shut = (layers: Layers): Layers => (layers.open ? { ...layers, open: null } : layers);
const opened = (layers: Layers, open: Layer): Layers => ({ ...layers, open });

/** Whether a list may be open: the fireteam's is for those on a side, and a vote for when one can be called. */
const listed = (list: ListLayer, { plays, votes }: Facts): boolean =>
  list === "voice" || (list === "fireteam" ? plays : votes);

/** The scores as the Esc menu opens them: they stay until they are shut. */
const areScores = (open: Layer | null): boolean => open?.is === "scores" && !open.held;

/**
 * The layers as the match has them now. The questions of joining open by themselves for somebody without a side, also for
 * one the server took off theirs. They wait only for the scores, which somebody may want to see before they choose. The end
 * of a match and the way to the next map shut everything.
 */
export function settled(layers: Layers, facts: Facts): Layers {
  if (!facts.known || facts.over) return shut(layers);
  const { open } = layers;
  if (!facts.plays && !layers.watches && open?.is !== "join" && !areScores(open))
    return opened(layers, { is: "join", step: null });
  // Whoever is moved off a side they joined later is asked again.
  const now = facts.plays && layers.watches ? { ...layers, watches: false } : layers;
  return open?.is === "list" && !listed(open.list, facts) ? shut(now) : now;
}

/** The questions of joining can be shut without an answer. */
export const mayShutJoin = (layers: Layers, { plays }: Facts): boolean => plays || layers.watches;

const LISTS: Readonly<Record<string, ListLayer>> = {
  [nameAt(PAGE_KEYS.voice)]: "voice",
  [nameAt(PAGE_KEYS.fireteam)]: "fireteam",
};
const HELD: Readonly<Record<string, "chart" | "scores">> = {
  [nameAt(PAGE_KEYS.map)]: "chart",
  [nameAt(PAGE_KEYS.scores)]: "scores",
};
/** As in the original: L asks all of it, and the others begin at one question. */
const STEPS: Readonly<Record<string, JoinStep | null>> = {
  [nameAt(PAGE_KEYS.join)]: null,
  [nameAt(PAGE_KEYS.side)]: "side",
  [nameAt(PAGE_KEYS.class)]: "class",
  [nameAt(PAGE_KEYS.start)]: "start",
};

/**
 * After a key went down that no open menu wanted. Null: it is not the layers' either, and goes on to the HUD, the page and
 * the game. `repeat`: the key is held, and one press does one thing.
 */
export function pressed(layers: Layers, key: string, repeat: boolean, facts: Facts): Layers | null {
  const { open } = layers;
  if (!facts.known || facts.over) return null;
  if (key === "Escape") return !open || (open.is === "join" && !mayShutJoin(layers, facts)) ? null : shut(layers);
  // Its own keys come first (menus/joining.ts), and nobody else hears the rest.
  if (open?.is === "join") return null;
  const [held, list] = [HELD[key], LISTS[key]];
  if (held) {
    if (repeat) return layers;
    return open?.is === held && !open.held ? shut(layers) : opened(layers, { is: held, held: true });
  }
  if (list) return !listed(list, facts) ? null : repeat ? layers : opened(layers, { is: "list", list });
  if (!Object.hasOwn(STEPS, key)) return null;
  // One who watches has no class to begin with.
  return repeat ? layers : opened(layers, { is: "join", step: facts.plays ? STEPS[key]! : null });
}

/** What a key is as it comes up. Whatever is held beside it: it was pressed without. */
export const upKey = ({ code, key }: Pick<KeyboardEvent, "code" | "key">): string =>
  menuKey({ code, key, ctrlKey: false, metaKey: false, altKey: false }) ?? "";

/** After a key came up, or with null all of them: the window lost the keyboard. */
export function released(layers: Layers, key: string | null): Layers {
  const { open } = layers;
  if (!open || open.is === "join" || open.is === "list" || !open.held) return layers;
  return key === null || HELD[key] === open.is ? shut(layers) : layers;
}

/** The Esc menu opened. The questions of joining stay under it, and everything else goes. */
export const interrupted = (layers: Layers): Layers => (layers.open?.is === "join" ? layers : shut(layers));

/** The server took what the player chose. */
export const joinedAs = (layers: Layers, side: Picks["side"]): Layers => ({ open: null, watches: side === "watch" });

/** What the Esc menu opens. The scores stay until Tab, Esc or the menu again. */
export const asked = (layers: Layers, what: "join" | "scores" | "vote"): Layers =>
  opened(
    layers,
    what === "join"
      ? { is: "join", step: null }
      : what === "scores"
        ? { is: "scores", held: false }
        : { is: "list", list: "vote" },
  );

/** Shuts what is open. */
export const closed = shut;

/** The page has the keys and the mouse, and the game neither. */
export const hasKeys = ({ open }: Layers, { over }: Facts): boolean => over || open?.is === "join";
/** Something covers the game's picture, or shows what of the HUD belongs to it itself. */
export const coversHud = ({ open }: Layers, { over }: Facts): boolean => over || (open !== null && open.is !== "list");
/** The small list of the next start shows, unless something else is open. */
export const showsWait = ({ open }: Layers, { waits }: Facts): boolean => waits && open === null;

/** Lives are counted: nobody loses one by a jump. */
const HOLD_MS = 1200;
/**
 * A wounded player's jump key is down: they give up, or start to where a life goes with it. What it gives back is called
 * as the key comes up. A tap is over before any timer is, so where a press is enough it counts at once. The HUD asks them
 * first, with that key (components/et/hud/Down.tsx), and the session keeps the key from the game (input.ts).
 */
export function givingUpBy(way: DownView["giveUp"], giveUp: () => void): (() => void) | undefined {
  if (way === "press") giveUp();
  if (way !== "hold") return;
  const timer = setTimeout(giveUp, HOLD_MS);
  return () => clearTimeout(timer);
}
