// The two flags of Capture the Flag (design/half-life-ctf.html): where each is, who has it, both scores, and what just
// happened. The mode's plugin sends them as numbers (apps/server/native/plugins/nostalgia_ctf.sma). Pure, so each rule
// is tested.

/** StatusValue slots: a score for each team, then four numbers for each flag. Blue comes first, red second. */
export const FLAG_SLOTS = { scores: 148, flags: 150 } as const;
/** A flag's four numbers, in the plugin's order. Its state arrives last. */
export const FLAG_PARTS = ["state", "carrier", "seconds", "place"] as const;
/** In the plugin's order. */
export const FLAG_STATES = ["home", "carried", "dropped"] as const;
export type FlagState = (typeof FLAG_STATES)[number];

/** The teams by their place in the plugin's numbers, and what they are called. */
export const FLAG_TEAMS = ["blue", "red"] as const;
export type FlagTeam = 0 | 1;
export const otherTeam = (team: FlagTeam): FlagTeam => (team ? 0 : 1);

export type Flag = {
  /** Null until the server says. */
  state: FlagState | null;
  /** Who has it, 0 for nobody, and who had it last. */
  carrier: number;
  last: number;
  /** Until it goes home by itself, while it lies somewhere. */
  seconds: number;
  /** How far it is from the blue flag's home, 0, to the red one's, 100. */
  place: number;
};

/** What just happened to a flag, and through whom, 0 for nobody. */
export type FlagNews = { what: "taken" | "dropped" | "returned" | "captured"; flag: FlagTeam; by: number; at: number };

export type Flags = {
  score: readonly [number, number];
  flags: readonly [Flag, Flag];
  /** The team whose score just rose: the flag that goes home next was captured. */
  scored: FlagTeam | null;
  news: FlagNews | null;
};

const away = (place: number): Flag => ({ state: null, carrier: 0, last: 0, seconds: 0, place });
const START: Flags = { score: [0, 0], flags: [away(0), away(100)], scored: null, news: null };

const replaced = <T>(pair: readonly [T, T], at: FlagTeam, value: T): readonly [T, T] =>
  at ? [pair[0], value] : [value, pair[1]];

function newsOf(was: Flags, team: FlagTeam, state: FlagState, now: number): FlagNews | null {
  const { state: before, last, carrier } = was.flags[team];
  // What was so as we joined is no news.
  if (before === null) return null;
  if (state === "carried") return { what: "taken", flag: team, by: carrier, at: now };
  if (state === "dropped") return { what: "dropped", flag: team, by: last, at: now };
  const captured = before === "carried" && was.scored === otherTeam(team);
  return { what: captured ? "captured" : "returned", flag: team, by: captured ? last : 0, at: now };
}

/** Takes in one of the plugin's numbers. The same flags when it says nothing new, or isn't about them. */
export function withFlags(flags: Flags | null, slot: number, value: number, now: number): Flags | null {
  const was = flags ?? START;
  const score = slot - FLAG_SLOTS.scores;
  if (score === 0 || score === 1) {
    if (flags && was.score[score] === value) return flags;
    const rose = was.flags[score].state !== null && value > was.score[score];
    return { ...was, score: replaced(was.score, score, value), scored: rose ? score : null };
  }
  const at = slot - FLAG_SLOTS.flags;
  if (at < 0 || at >= 2 * FLAG_PARTS.length) return flags;
  const team: FlagTeam = at < FLAG_PARTS.length ? 0 : 1;
  const part = FLAG_PARTS[at % FLAG_PARTS.length]!;
  const flag = was.flags[team];
  const put = (change: Partial<Flag>): Flags => ({
    ...was,
    flags: replaced(was.flags, team, { ...flag, ...change }),
  });
  if (part === "state") {
    const state = FLAG_STATES[value];
    if (!state || state === flag.state) return flags;
    const news = newsOf(was, team, state, now);
    return { ...put({ state }), news: news ?? was.news, scored: news?.what === "captured" ? null : was.scored };
  }
  if (flags && flag[part] === value) return flags;
  return put(part === "carrier" && value > 0 ? { carrier: value, last: value } : { [part]: value });
}

/** The team whose flag a player carries, or null. */
export function carriedBy(flags: Flags | null, player: number | null): FlagTeam | null {
  if (!flags || player === null) return null;
  const at = flags.flags.findIndex((flag) => flag.state === "carried" && flag.carrier === player);
  return at === 0 || at === 1 ? at : null;
}

/** How long the middle of the screen says what happened. */
export const NEWS_MS = 4000;

/** Who reads it: their number and team, null for a spectator. */
export type FlagReader = {
  me: number | null;
  team: FlagTeam | null;
  nameOf: (player: number) => string | undefined;
};
/** A big line, a small one under it, and whose colour it is in. */
export type FlagWords = { title: string; text?: string; team: FlagTeam };

export function flagSays({ news, flags }: Flags, now: number, { me, team, nameOf }: FlagReader): FlagWords | null {
  if (!news || now - news.at >= NEWS_MS) return null;
  const { what, flag, by } = news;
  const own = flag === team;
  const mine = me !== null && by === me;
  const who = mine ? "You" : (nameOf(by) ?? "Someone");
  const colour = FLAG_TEAMS[flag];
  const theFlag = own ? "Your flag" : `The ${colour} flag`;
  switch (what) {
    case "taken": {
      if (own) return { title: `${who} has your flag`, text: "You can’t score until it is back", team: flag };
      if (!mine) return { title: `${who} has the ${colour} flag`, team: flag };
      const home = team !== null && flags[team].state === "home";
      return {
        title: `You have the ${colour} flag`,
        text: home ? "Bring it to your own" : "Your own has to come home before you can score",
        team: flag,
      };
    }
    case "dropped":
      return {
        title: `${theFlag} is on the ground`,
        ...(team !== null && { text: own ? "Touch it to send it home" : "Take it before they send it home" }),
        team: flag,
      };
    case "returned":
      return { title: `${theFlag} is home again`, team: flag };
    case "captured": {
      const scorer = otherTeam(flag);
      const name = FLAG_TEAMS[scorer];
      return {
        title: `${name.charAt(0).toUpperCase()}${name.slice(1)} scores`,
        text: `${who} captured ${own ? "your" : `the ${colour}`} flag`,
        team: scorer,
      };
    }
  }
}

/** Where a flag is, for those who can't see the line. */
export function flagPlace(
  { state, carrier, seconds }: Flag,
  team: FlagTeam,
  nameOf: (player: number) => string | undefined,
): string {
  const flag = `${FLAG_TEAMS[team]} flag`;
  if (state === "carried") return `${flag}: ${nameOf(carrier) ?? "someone"} has it`;
  return state === "dropped" ? `${flag}: on the ground, ${seconds} seconds left` : `${flag}: at home`;
}
