// A match between two teams as its HUD shows it (design/quake3-team-hud.html, B Faces by the score): who is on which
// side, how the player's teammates are doing, and which team leads. Pure, so it is unit tested.
import type { HudState, Kill } from "./match";
import { plainText, type Powerup, type Weapon } from "./names";
import { CONFIG, GAME, otherSide, type Side, SIDE_NAMES, SIDES } from "./servertext";

/** Below this much health a teammate is in trouble, and the HUD says where. */
const TROUBLE = 35;
/** A fragged player's face is grey this long: the game doesn't say when they are back. */
export const DOWN_MS = 2000;

/** What only the player's own team is told. */
export type Shape = { health: number; armour: number; weapon: Weapon | null; powerup: Powerup | null; place: string };
export type Member = { client: number; name: string; head: string; shape: Shape | null };
export type Team = { side: Side; score: number; members: readonly Member[] };
export type Teams = {
  /** The side of the player, or of the one they follow; null for one who watches from nowhere. */
  own: Side | null;
  left: Team;
  right: Team;
};

export const scoreOf = ({ first, second }: Pick<HudState, "first" | "second">, side: Side): number =>
  (side === "red" ? first : second) ?? 0;

/** Whose eyes the picture is from. */
const viewer = ({ follows, self }: HudState): number => follows ?? self;
export const ownSide = (state: HudState): Side | null => state.players.get(viewer(state))?.side ?? null;

const placeOf = (config: HudState["config"], place: number): string =>
  place > 0 ? plainText(config.get(CONFIG.places + place) ?? "") : "";

/** Where the player's teammate is, by name; "" when it isn't known. */
export const mateAt = ({ mates, config }: Pick<HudState, "mates" | "config">, client: number): string =>
  placeOf(config, mates.get(client)?.place ?? 0);

/** The player's own team is on the left, without the player: the rest of the picture is about them. */
export function teamsOf(state: HudState): Teams {
  const own = ownSide(state);
  const left = own ?? "red";
  const team = (side: Side): Team => ({
    side,
    score: scoreOf(state, side),
    members: [...state.players]
      .filter(([client, player]) => player.side === side && !(own && client === viewer(state)))
      .toSorted(([a], [b]) => a - b)
      .map(([client, { name, head }]) => {
        const mate = side === own ? state.mates.get(client) : undefined;
        return {
          client,
          name,
          head,
          shape: mate
            ? {
                health: mate.health,
                armour: mate.armour,
                weapon: mate.weapon,
                powerup: mate.powerups[0] ?? null,
                place: placeOf(state.config, mate.place),
              }
            : null,
        };
      }),
  });
  return { own, left: team(left), right: team(otherSide(left)) };
}

export type Condition = "fine" | "hurt" | "trouble" | "dead";
export function conditionOf({ health }: Shape): Condition {
  if (health <= 0) return "dead";
  if (health < TROUBLE) return "trouble";
  return health < 70 ? "hurt" : "fine";
}

/** "Daemia, Upper Hallway" for each teammate in trouble, the worst first. */
export function troubles({ left, own }: Teams): string[] {
  if (!own) return [];
  return left.members
    .flatMap(({ name, shape }) => (shape && conditionOf(shape) === "trouble" ? [{ name, shape }] : []))
    .toSorted((a, b) => a.shape.health - b.shape.health)
    .map(({ name, shape }) => (shape.place ? `${name}, ${shape.place}` : name));
}

/** The latest death of each player the feed still knows, by their number. */
export const deathsIn = (kills: readonly Kill[]): Map<number, number> =>
  new Map(kills.map(({ victim, at }) => [victim, at]));

/** What ends the match: frags, or captures in Capture the Flag; 0 without a limit. */
export const goalOf = ({ rules }: Pick<HudState, "rules">): number =>
  (rules?.type === GAME.flags ? rules.captures : rules?.frags) ?? 0;

/** How the match stands, for the card of a frag. A few captures are told as a score, and many frags as a lead. */
export function leadOf(state: Pick<HudState, "first" | "second" | "rules">): string {
  const [red, blue] = SIDES.map((side) => scoreOf(state, side)) as [number, number];
  if (red === blue) return `Level at ${red}`;
  const leads = `${SIDE_NAMES[red > blue ? "red" : "blue"]} leads`;
  if (state.rules?.type === GAME.flags) return `${leads} ${Math.max(red, blue)} to ${Math.min(red, blue)}`;
  return `${leads} by ${Math.abs(red - blue)}`;
}

/** Who won, or null for a tie. */
export function winnerOf(state: Pick<HudState, "first" | "second">): Side | null {
  const [red, blue] = SIDES.map((side) => scoreOf(state, side)) as [number, number];
  return red === blue ? null : red > blue ? "red" : "blue";
}

export const membersOf = ({ players }: Pick<HudState, "players">, side: Side) =>
  [...players].filter(([, player]) => player.side === side).map(([client, player]) => ({ client, ...player }));

/** The side the server would give the player: the smaller without them, or the one that is behind (g_client.c). */
export function neededSide(state: HudState): Side {
  const [red, blue] = SIDES.map(
    (side) => membersOf(state, side).filter(({ client }) => client !== state.self).length,
  ) as [number, number];
  if (red !== blue) return red < blue ? "red" : "blue";
  return scoreOf(state, "blue") > scoreOf(state, "red") ? "red" : "blue";
}
