// The end of a match: who won, both sides' numbers, one player's own, the best in each field, and when it goes on.
import { awardsView } from "./awards";
import { SIDE_NAMES, type Side } from "./classes";
import { asClock } from "./clock";
import { CS, winner } from "./config";
import { lastFeat } from "./feed";
import { levelsOf, type Match, ownSide, playerOf, selfOf, sideOfPlayer } from "./match";
import { BODY, isOver } from "./numbers";
import { rankView, skillView } from "./pieces";
import { accuracyOf, deathsOf, killsOf, sidesFrom, sumOf, weaponCounts } from "./scores";
import { REWARDS, SKILLS } from "./skills";
import { whole } from "./text";
import type { EndRow, EndSide, EndView, PersonView, SkillGain } from "./view";

/** The game waits so long for the next map. A server with another time says that the end began earlier or later. */
const WAITS_MS = 60_000;

const timeOf = (state: Match, index: number): number | null => {
  const text = state.strings.get(index);
  return text ? whole(text) : null;
};

/** Seconds the match took. */
function played(state: Match): number | null {
  const [began, ended] = [timeOf(state, CS.began), timeOf(state, CS.ended)];
  return began === null || ended === null || ended <= began ? null : Math.round((ended - began) / 1000);
}

/** A match ends by an objective within moments of it; what was done before that did not end it. */
const ENDS_MS = 10_000;
/** What the match was won by; empty when its time ran out. */
function wonBy(state: Match, won: Side | "nobody" | null, seconds: number | null, ended: number | null): string {
  const limit = Number(state.rules.timelimit ?? 0) * 60;
  const ranOut = limit > 0 && seconds !== null && seconds >= limit;
  return won === "nobody" || ended === null || ranOut ? "" : lastFeat(state, ended - ENDS_MS);
}

function sideRows(state: Match, side: Side): EndSide {
  const rows = (state.scores?.list ?? [])
    .filter(({ client }) => sideOfPlayer(state, client) === side)
    .map(({ client, xp }): EndRow => {
      const deeds = state.end.deeds.get(client);
      return {
        client,
        name: playerOf(state, client)?.name ?? "",
        you: client === selfOf(state),
        cls: playerOf(state, client)?.cls ?? null,
        xp,
        kills: deeds?.kills ?? null,
        assists: deeds?.assists ?? null,
        deaths: deeds?.deaths ?? null,
      };
    })
    .toSorted((a, b) => b.xp - a.xp || a.client - b.client);
  return { side, xp: sumOf(rows), rows };
}

/** One player's own numbers, as far as the server has told them. */
export function personView(state: Match, client: number): PersonView | null {
  const player = playerOf(state, client);
  if (!player) return null;
  const side = sideOfPlayer(state, client);
  const statistics = state.statistics.get(client);
  const { deeds: allDeeds, minutes, accuracy, hits: allHits } = state.end;
  const deeds = allDeeds.get(client);
  const hits = allHits.get(client);
  const time = minutes.get(client);
  const weapons = statistics?.weapons.length ? statistics.weapons : (hits?.weapons ?? []);
  const levels = levelsOf(state, client);
  const before = state.began.get(client) ?? levels;
  const share = accuracy.get(client);
  const struck = hits ? hits.head + hits.arms + hits.body + hits.legs : 0;
  return {
    client,
    name: player.name,
    side,
    cls: player.cls,
    rank: player.rank === null ? null : rankView(player.rank, side),
    xp: state.scores?.list.find((score) => score.client === client)?.xp ?? 0,
    kills: deeds?.kills ?? (statistics ? killsOf(statistics) : 0),
    assists: deeds?.assists ?? statistics?.assists ?? 0,
    deaths: deeds?.deaths ?? (statistics ? deathsOf(statistics) : 0),
    gibs: deeds?.gibs ?? statistics?.gibs ?? 0,
    ownKills: deeds?.ownKills ?? statistics?.ownKills ?? 0,
    teamKills: deeds?.teamKills ?? statistics?.teamKills ?? 0,
    minutes: time ? time.axis + time.allies : 0,
    accuracy: accuracyOf(weapons) ?? (share && share.accuracy > 0 ? share.accuracy / 100 : null),
    damage: statistics?.damage ?? null,
    taken: statistics?.taken ?? null,
    skills: SKILLS.map((skill): SkillGain => {
      const won = levels[skill] > before[skill];
      return {
        ...skillView(skill, levels),
        before: Math.min(before[skill], levels[skill]),
        xp: Math.max(0, statistics?.skills[skill] ?? 0),
        won: won ? (REWARDS[skill][levels[skill] - 1] ?? "") : "",
      };
    }),
    weapons: weaponCounts(weapons),
    body:
      hits && struck > 0
        ? { head: hits.head / struck, arms: hits.arms / struck, body: hits.body / struck, legs: hits.legs / struck }
        : null,
  };
}

/** Who has said that they are ready for the next map. Bots and those who only watch don't count. */
function ready(state: Match): EndView["ready"] {
  const people = (state.scores?.list ?? []).filter(
    ({ client, bot }) => !bot && !playerOf(state, client)?.bot && sideOfPlayer(state, client) !== null,
  );
  const you = ((state.numbers?.entityFlags ?? 0) & BODY.ready) !== 0;
  const yes = people.filter((score) => (score.client === selfOf(state) ? you : score.ready)).length;
  return { yes, of: people.length, you };
}

/** `client`: whose numbers show at the right, when a line of a table is picked. */
export function endView(state: Match, client: number | null = null): EndView | null {
  const n = state.numbers;
  if (!n || !isOver(n)) return null;
  const won = winner(state.strings);
  const seconds = played(state);
  const ended = timeOf(state, CS.ended);
  return {
    winner: won,
    title: won === null ? "The match is over" : won === "nobody" ? "Nobody wins" : `The ${SIDE_NAMES[won]} win`,
    said: wonBy(state, won, seconds, ended) || (seconds === null ? "" : `After ${asClock(seconds)}.`),
    played: seconds,
    nextIn: ended === null ? null : Math.max(0, Math.ceil((ended + WAITS_MS - n.time) / 1000)),
    ready: ready(state),
    sides: sidesFrom(ownSide(state)).map((side) => sideRows(state, side)),
    person: (client === null ? null : personView(state, client)) ?? (ownSide(state) ? personView(state, n.self) : null),
    awards: awardsView(state),
  };
}
