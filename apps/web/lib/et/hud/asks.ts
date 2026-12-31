// A question to the player (a vote, an invitation) and what came of one: one line at a time, in the order the server
// takes the answers. F1 says yes, F2 no.
import type { Sign } from "./art";
import { BODY } from "./numbers";
import { type Asked, fireteamOf, lately, type Match, sideOfPlayer } from "./match";
import { type Side, SIDE_NAMES } from "./classes";
import { type Vote, vote, VOTE_MS } from "./config";
import { nameOf } from "./feed";
import type { Question } from "./lines";
import type { AskView } from "./view";

const QUESTION_MS = 20_000;
const NEWS_MS = 10_000;
/** What was said to a question stays to be seen. */
const SAID_MS = 1_500;

/** The server gives an answer to the first of these that is open, and to the vote last. */
const ORDER: readonly Question[] = ["complain", "apply", "invite", "propose", "private", "make", "join"];

type Part = AskView["text"][number];
const word = (text: string): Part => ({ text, strong: false, side: null });
const thing = (text: string): Part => ({ text, strong: true, side: null });
const secondsLeft = (left: number): number => Math.max(0, Math.ceil(left / 1000));

/** The question the server takes the next answer for, or null: then an answer goes to the vote. */
export const openQuestion = (state: Match): Asked | null =>
  lately(state, state.asked, QUESTION_MS)
    .toSorted((a, b) => ORDER.indexOf(a.about) - ORDER.indexOf(b.about))
    .find(({ said }) => said === null) ?? null;

export function askView(state: Match): AskView | null {
  const who = (client: number): Part => ({
    text: nameOf(state, client) || "Somebody",
    strong: true,
    side: sideOfPlayer(state, client),
  });
  const open = openQuestion(state);
  if (open) return question(open, who, secondsLeft(QUESTION_MS - (state.time - open.at)), state);
  const now = voteNow(state);
  if (now) return now;
  return newsNow(state);
}

/** What the answers to each are called. */
const ANSWERS: Readonly<Partial<Record<Question, { yes: string; no: string }>>> = {
  apply: { yes: "Take them", no: "No" },
  propose: { yes: "Take them", no: "No" },
  invite: { yes: "Join", no: "No" },
};
const SIGNS: Readonly<Record<Question, Sign>> = {
  apply: "team",
  invite: "team",
  propose: "team",
  private: "lock",
  make: "team",
  join: "team",
  complain: "lost",
};

function question(
  { key, about, client, by }: Asked,
  who: (client: number) => Part,
  left: number,
  state: Match,
): AskView {
  const texts: Readonly<Record<Question, () => Part[]>> = {
    apply: () => [who(client), word(" wants to join your fireteam")],
    invite: () => [who(client), word(" invites you to "), thing(fireteamOf(state, client)?.name ?? "their fireteam")],
    propose: () => [who(by), word(" proposes "), who(client)],
    private: () => [word("Make your fireteam private?")],
    make: () => [word("No fireteam is free. Make one?")],
    join: () => [word("Join a free fireteam?")],
    complain: () => [who(client), word(" shot you, and is on your side. Complain?")],
  };
  return {
    key: `q${key}`,
    text: texts[about](),
    sign: SIGNS[about],
    answers: ANSWERS[about] ?? { yes: "Yes", no: "No" },
    votes: null,
    said: null,
    left,
  };
}

/** The votes in the page's words, by what the server writes and by the names one calls them with. */
const VOTES: readonly (readonly [RegExp, (value: string) => string])[] = [
  [/^\[?poll\]? *(.*)$/i, (value) => value],
  [/^(?:load )?next ?map\b/i, () => "the next map"],
  [/^map ?restart\b/i, () => "start the map again"],
  [/^match ?reset\b/i, () => "start the match again"],
  [/^start ?match\b/i, () => "start the match"],
  [/^(?:change )?map (?:to )?(.+)$/i, (value) => `the map ${value}`],
  [/^(?:change )?campaign (?:to )?(.+)$/i, (value) => `the campaign ${value}`],
  [/^kick (.+)$/i, (value) => `remove ${value}`],
  [/^mute (.+)$/i, (value) => `mute ${value}`],
  [/^un-?mute (.+)$/i, (value) => `let ${value} talk again`],
  [/^shuffle ?teams/i, () => "mix the sides"],
  [/^swap ?teams\b/i, () => "change the sides"],
  [/^surrender \[(axis|allies)\]/i, (value) => `the ${SIDE_NAMES[value.toLowerCase() as Side]} give up the match`],
  [/^surrender\b/i, () => "give up the match"],
  [/^coin ?toss\b/i, () => "toss a coin"],
  [/^time ?limit (.+)$/i, (value) => `${value} minutes a match`],
];
export function voteText(text: string): string {
  for (const [pattern, say] of VOTES) {
    const found = pattern.exec(text.trim());
    if (found) return say(found.slice(1).find((part) => part !== undefined) ?? "");
  }
  return text;
}

/** Who called it stands behind it on servers that say so. */
const CALLER = / \(called by .*\)$/i;

/** The vote that is on, or null. */
export function openVote(state: Match): Vote | null {
  const now = vote(state.strings);
  return now && state.time - now.began < VOTE_MS ? now : null;
}

function voteNow(state: Match): AskView | null {
  const now = openVote(state);
  if (!now) return null;
  const voted = ((state.numbers?.entityFlags ?? 0) & BODY.voted) !== 0;
  const said = state.voted ?? (voted ? "voted" : null);
  const poll = /^\[?poll\]?/i.test(now.text);
  return {
    key: `v${now.began}`,
    text: [word(poll ? "Asked of all: " : "A vote: "), thing(voteText(titled(state, now.text.replace(CALLER, ""))))],
    sign: "tick",
    answers: said ? null : { yes: "Yes", no: "No" },
    votes: { yes: now.yes, no: now.no },
    said,
    left: secondsLeft(VOTE_MS - (state.time - now.began)),
  };
}
/** The server names a map by its file. */
const titled = ({ maps }: Match, text: string): string => {
  const file = / to (\S+)$/.exec(text)?.[1];
  const title = maps.find((map) => map.file === file?.toLowerCase())?.title;
  return title ? text.slice(0, -file!.length) + title : text;
};

function newsNow(state: Match): AskView | null {
  const said = lately(state, state.asked, QUESTION_MS).find(
    (one) => one.said !== null && state.time - one.at < SAID_MS,
  );
  const last = state.answered && lately(state, [state.answered], NEWS_MS)[0];
  if (said || !last) return null;
  const { about, answer, key } = last;
  const texts: Readonly<Record<string, readonly [string, Sign]>> = {
    "apply sent": ["Your wish to join was sent", "clock"],
    "apply refused": ["They said no", "lost"],
    "apply approved": ["You are in the fireteam", "tick"],
    "invite sent": ["Your invitation was sent", "clock"],
    "invite refused": ["They said no", "lost"],
    "invite approved": ["They joined your fireteam", "tick"],
    "propose sent": ["The leader was asked", "clock"],
    "propose refused": ["The leader said no", "lost"],
    "propose approved": ["The leader said yes", "tick"],
    "complain sent": ["Your complaint was sent", "tick"],
    "complain refused": ["No complaint was sent", "tick"],
  };
  const found = texts[`${about} ${answer}`];
  return found
    ? { key: `n${key}`, text: [word(found[0])], sign: found[1], answers: null, votes: null, said: null, left: null }
    : null;
}
