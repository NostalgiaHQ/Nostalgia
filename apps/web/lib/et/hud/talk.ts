// What people say and call, above the fireteam. The words of a call come from the game's own files, by the caller's side.
import type { Sign } from "./art";
import type { Side } from "./classes";
import { lately, type Match, type Said, sideOfPlayer } from "./match";
import { squareOf } from "./map";
import { whoView } from "./pieces";
import type { TalkView } from "./view";
import { callSign, callWords } from "./voice";
import { sayingOf } from "./voiceList";

const TALK_MS = 10_000;
const LINES = 6;

/** The words of a call: the caller's own, the game's, or ours. */
export function wordsOf(state: Match, said: Said, side: Side | null): string {
  if (said.text || said.call === null) return said.text;
  const lists = state.voices;
  const game = lists && sayingOf(lists[side ?? "allies"], said.call, said.random, said.recording);
  return game || callWords(said.call) || said.call;
}

export function talkLine(state: Match, said: Said): TalkView {
  const side = sideOfPlayer(state, said.from);
  const sign: Sign = said.call === null ? "chat" : callSign(said.call);
  // One who has left is still named by what they said.
  const from =
    whoView(state, said.from) ?? (said.name ? { client: said.from, name: said.name, side: null, you: false } : null);
  return {
    key: said.key,
    from,
    to: said.to,
    text: wordsOf(state, said, side),
    voice: said.call !== null,
    sign,
    square: said.place && squareOf(state.map?.bounds ?? null, said.place),
  };
}

export const talkView = (state: Match): readonly TalkView[] =>
  lately(state, state.talk, TALK_MS)
    .slice(-LINES)
    .map((said) => talkLine(state, said));

/** All that was said, for the end of a match and a list one opens. */
export const allTalk = (state: Match): readonly TalkView[] => state.talk.map((said) => talkLine(state, said));
