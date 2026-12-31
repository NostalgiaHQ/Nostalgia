// What the page /dev/et shows, by its address: ?view=join&is=class&back=sand&friends=3&men=16&long=1&moves=1. Anything
// that is missing or unknown is as the first of its list.

/** The HUD in a moment of a match, without a menu. */
export const MOMENTS = ["play", "walk", "far", "look", "act", "wounded", "news", "watch"] as const;
export type Moment = (typeof MOMENTS)[number];

/** The menus, each with its states. */
export const MENUS = {
  join: [
    ...(["side", "class", "weapon", "start", "change", "two"] as const),
    ...(["again", "other", "watching", "shut", "refused", "lost", "early"] as const),
  ],
  wait: ["small", "class", "weapon", "two", "start", "lost", "lives", "none", "early"],
  chart: ["map", "papers"],
  scores: ["now", "full", "lives", "papers", "early"],
  end: ["all", "full", "draw", "own", "best"],
  voice: ["groups", "calls", "all", "more"],
  team: ["calls", "medic", "member", "propose", "leader", "invite", "many", "none"],
  vote: ["calls", "maps"],
  ask: [
    ...(["vote", "voted", "free", "make", "invite", "apply", "propose"] as const),
    ...(["close", "asked", "took", "refused", "lives", "last"] as const),
  ],
  sight: ["scope", "unsteady", "glasses", "mortar", "aside"],
} as const;
export type MenuName = keyof typeof MENUS;
export type MenuState<M extends MenuName> = (typeof MENUS)[M][number];
/** A menu in one of its states. */
export type MenuMoment = { [M in MenuName]: { view: M; is: MenuState<M> } }[MenuName];

export const BACKS = ["sand", "snow", "dark"] as const;
export type Back = (typeof BACKS)[number];
/** How many mates the fireteam has. */
export const FRIENDS = [3, 5, 0] as const;

export type PreviewAddress = (MenuMoment | { view: Moment; is: "" }) & {
  back: Back;
  friends: (typeof FRIENDS)[number];
  /** Players on each side. */
  men: 8 | 16;
  /** Names as long as people choose them. */
  long: boolean;
  /** The player turns and walks: for what is drawn with every picture. */
  moves: boolean;
};

const pick = <T extends string | number>(list: readonly T[], value: string | undefined): T =>
  list.find((one) => String(one) === value) ?? list[0]!;
export const isMenu = (view: string | undefined): view is MenuName => view !== undefined && Object.hasOwn(MENUS, view);

export function readAddress(query: Readonly<Record<string, string | string[] | undefined>>): PreviewAddress {
  const one = (name: string): string | undefined => {
    const value = query[name];
    return Array.isArray(value) ? value[0] : value;
  };
  const view = one("view");
  const shown = isMenu(view)
    ? ({ view, is: pick<string>(MENUS[view], one("is")) } as MenuMoment)
    : { view: pick(MOMENTS, view), is: "" as const };
  return {
    ...shown,
    back: pick(BACKS, one("back")),
    friends: pick(FRIENDS, one("friends")),
    men: one("men") === "16" ? 16 : 8,
    long: one("long") === "1",
    moves: one("moves") === "1",
  };
}
export const addressOf = ({ view, is, back, friends, men, long, moves }: PreviewAddress): string =>
  `?${new URLSearchParams({
    view,
    ...(is ? { is } : {}),
    back,
    friends: String(friends),
    ...(men === 16 ? { men: "16" } : {}),
    ...(long ? { long: "1" } : {}),
    ...(moves ? { moves: "1" } : {}),
  }).toString()}`;
