// What just happened, at the edges of the picture: who died by what, news of the match, XP won, and the lines in the
// middle. Each stays a moment by the server's time.
import type { Sign } from "./art";
import { lately, type Match, ownSide, playerOf } from "./match";
import { asWeapon, rankView, whoView } from "./pieces";
import { REWARDS, SKILL_NAMES } from "./skills";
import type { CentreView, GainView, KillView, NewsView, PromotionView } from "./view";
import { meansOf } from "./weapons";

const KILL_MS = 7000;
const NEWS_MS = 7000;
const GAIN_MS = 3000;
const PROMOTION_MS = 6000;
const LINE_MS = 4000;
const BANNER_MS = 10_000;
/** The most at once: older ones go first. */
const KILLS = 5;
const NEWS = 4;
const GAINS = 3;

export const killsView = (state: Match): readonly KillView[] =>
  lately(state, state.deaths, KILL_MS)
    .slice(-KILLS)
    .flatMap(({ key, means, who, by, head }): KillView[] => {
      const died = whoView(state, who);
      if (!died) return [];
      const killer = by === who ? null : whoView(state, by);
      const how = meansOf(means);
      return [
        {
          key,
          by: killer,
          who: died,
          weapon: asWeapon(0, how),
          head,
          teamKill: killer !== null && killer.side !== null && killer.side === died.side,
          words: killer ? "" : how.words,
        },
      ];
    });

/** PM_*: the sign of the news, and whether it tells of an objective. */
const KINDS: Readonly<Record<number, { sign: Sign; big: boolean }>> = {
  0: { sign: "dynamite", big: true },
  1: { sign: "build", big: true },
  2: { sign: "mine", big: false },
  4: { sign: "flag", big: false },
  5: { sign: "documents", big: true },
  6: { sign: "breach", big: true },
  7: { sign: "team", big: false },
  8: { sign: "ammo", big: false },
  9: { sign: "medkit", big: false },
  10: { sign: "lightweapons", big: false },
  11: { sign: "team", big: false },
  13: { sign: "flag", big: true },
  14: { sign: "team", big: false },
};
const OTHER = { sign: "flag", big: false } as const;
/** Of dynamite: it was planted, or defused. */
const DEFUSED = 1;

export const newsView = (state: Match): readonly NewsView[] =>
  lately(state, state.news, NEWS_MS)
    .slice(-NEWS)
    .map(({ key, kind, state: how, text }) => ({
      key,
      text,
      ...(kind === 0 && how === DEFUSED ? { sign: "dynamiteOff" as const, big: true } : (KINDS[kind] ?? OTHER)),
    }));

export const gainsView = (state: Match): readonly GainView[] =>
  lately(state, state.gains, GAIN_MS)
    .slice(-GAINS)
    .map(({ key, skill, points, reason }) => ({ key, skill, name: SKILL_NAMES[skill], points, reason }));

/** The last new level or rank. */
export function promotionView(state: Match): PromotionView | null {
  const last = lately(state, state.promotions, PROMOTION_MS).at(-1);
  if (!last) return null;
  const { key, skill, level } = last;
  if (skill === null) {
    const rank = rankView(level, ownSide(state));
    return { key, sign: "medal", title: rank.name, text: "Your new rank", rank };
  }
  const gives = REWARDS[skill][level - 1] ?? "";
  return {
    key,
    sign: skill,
    title: `${SKILL_NAMES[skill]}, level ${level}${gives && ":"}`,
    text: gives,
    rank: null,
  };
}

/** Who the engine names in the middle would be named in the feed as well: only the server's own lines show here. */
export function centreView(state: Match): CentreView {
  const [line] = state.centre ? lately(state, [state.centre], LINE_MS) : [];
  const [banner] = state.banner ? lately(state, [state.banner], BANNER_MS) : [];
  return {
    line: line ? { key: line.key, text: line.text } : null,
    banner: banner ? { key: banner.key, text: banner.text } : null,
    near: state.near || null,
  };
}

/** PM_ANNOUNCE: what a map's own script says of an objective. PM_DESTRUCTION: 1 destroyed, 0 only damaged. */
const ANNOUNCED = 13;
const DESTRUCTION = 6;
const DESTROYED = 1;
/**
 * The last news since `from` that can end a match. Dynamite that was planted or defused can't, nor anything built, nor a
 * theft: once what was stolen is brought home, the script announces it.
 */
export const lastFeat = (state: Match, from: number): string =>
  state.news.findLast(
    ({ kind, state: how, at }) => at >= from && (kind === ANNOUNCED || (kind === DESTRUCTION && how === DESTROYED)),
  )?.text ?? "";

export const nameOf = (state: Match, client: number): string => playerOf(state, client)?.name ?? "";
