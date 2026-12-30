// The two flags of Capture the Flag as its HUD tells them (design/quake3-ctf-hud.html, B In words): where each is, who
// has it, and when a dropped one returns. Pure, so it is unit tested.
import type { HudState } from "./match";
import { GAME, otherSide, type Player, type Rules, type Side, SIDE_NAMES, SIDES } from "./servertext";
import { mateAt, ownSide } from "./team";

export type Flag = {
  at: "home" | "taken" | "dropped";
  /** Who has it: the server says a name when it is taken, and in the list of scores. */
  by: number | null;
  /** When a dropped one returns by itself, on the server's clock. Null when it was dropped before the player came. */
  until: number | null;
};
export type Flags = Readonly<Record<Side, Flag>>;

const HOME: Flag = { at: "home", by: null, until: null };
export const bothHome: Flags = { red: HOME, blue: HOME };
/** A dropped flag returns by itself after this long (g_items.c). */
export const RETURN_MS = 30_000;

export const isFlagGame = (rules: Rules | null): boolean => rules?.type === GAME.flags;

/** The server's word on both flags: a character each, red's first, 0 at home, 1 taken, 2 dropped. */
export function flagsIn(text: string, before: Flags, time: number | null): Flags {
  const read = (side: Side, i: number): Flag => {
    const at = text[i] === "1" ? "taken" : text[i] === "2" ? "dropped" : "home";
    // Its taker's name comes just before this, so it is kept.
    if (at === "taken") return { at, by: before[side].by, until: null };
    if (at === "home") return HOME;
    return before[side].at === at ? before[side] : { at, by: null, until: time === null ? null : time + RETURN_MS };
  };
  return { red: read("red", 0), blue: read("blue", 1) };
}

const TOLD = /^(.*) (got|captured) the (RED|BLUE) flag!$/;
export type FlagNews = { what: "got" | "captured"; flag: Side; by: number | null; name: string };
/** What a line the server prints for everyone says of a flag. The one it names is on the other side. */
export function flagNews(said: string, players: ReadonlyMap<number, Player>): FlagNews | null {
  const [, name, what, colour] = TOLD.exec(said) ?? [];
  if (name === undefined) return null;
  const flag: Side = colour === "RED" ? "red" : "blue";
  const found = [...players].find(([, player]) => player.name === name && player.side === otherSide(flag));
  return { what: what as FlagNews["what"], flag, by: found?.[0] ?? null, name };
}

export const withTaker = (flags: Flags, side: Side, by: number | null): Flags => ({
  ...flags,
  [side]: { ...flags[side], by },
});

/** A flag is away and the page doesn't know who has it, as after joining: the list of scores says. */
export const wantsTaker = ({ rules, flags, players }: HudState): boolean =>
  isFlagGame(rules) && SIDES.some((side) => flags[side].at === "taken" && !players.has(flags[side].by ?? -1));

export type FlagLine = {
  side: Side;
  /** Who has it, "You" for the player, and null when it was dropped. */
  who: string | null;
  /** "has your flag", "dropped". */
  what: string;
  /** Where on the map, which only their own team knows. */
  place: string | null;
  /** Seconds until it returns, or null when that isn't known. */
  seconds: number | null;
};

/** A line for each flag that is away, the player's own first. */
export function flagLines(state: HudState): FlagLine[] {
  const { flags, players, self, snap } = state;
  const own = ownSide(state);
  const first = own ?? "red";
  return [first, otherSide(first)].flatMap((side): FlagLine[] => {
    const { at, by, until } = flags[side];
    const flag = side === own ? "your flag" : `the ${side} flag`;
    if (at === "home") return [];
    if (at === "dropped") {
      const seconds = until === null || !snap ? null : Math.max(1, Math.ceil((until - snap.time) / 1000));
      return [
        { side, who: null, what: `${side === own ? "Your" : SIDE_NAMES[side]} flag dropped`, place: null, seconds },
      ];
    }
    if (by !== null && by === self) return [{ side, who: "You", what: `have ${flag}`, place: null, seconds: null }];
    const player = by === null ? undefined : players.get(by);
    const who = player?.name ?? SIDE_NAMES[otherSide(side)];
    return [{ side, who, what: `has ${flag}`, place: (by !== null && mateAt(state, by)) || null, seconds: null }];
  });
}

/** The flag the player has, or the one they follow. The snapshot says it first. */
export const heldFlag = ({ snap }: Pick<HudState, "snap">): Side | null => snap?.flag ?? null;

/** What to do with it: a team scores only while its own flag is home. */
export function flagAdvice(state: HudState): string | null {
  const held = state.follows === null && state.phase === "playing" ? heldFlag(state) : null;
  if (!held) return null;
  return state.flags[otherSide(held)].at === "home"
    ? "Take it to your flag to score"
    : "Hold on to it: you can’t score until your flag is back";
}
