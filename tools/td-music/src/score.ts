// How music is written down here: tunes, figures that follow the chords, and drum patterns, in short texts. They become
// notes at a beat. Four beats to a bar throughout.
import type { Instrument } from "./instruments.ts";

export const BEATS = 4;
export type Note = {
  /** Beats from the loop's start, and how many it lasts. */
  at: number;
  beats: number;
  midi: number;
  velocity: number;
};
export type Part = {
  name: string;
  play: Instrument;
  notes: readonly Note[];
  /** How loud the part is where it plays, in LUFS, before the whole is set. */
  level: number;
  /** -1 left to 1 right. */
  pan?: number;
  /** A section spread from left to right. */
  wide?: boolean;
  /** How much of it goes to the hall, from 0 to 1. */
  hall: number;
  /** How far, from 0 to 1, it makes room at each of the `duckedBy` part's notes. */
  duck?: number;
  /** What the harmony's tests look at. */
  role?: "tune" | "bass";
};
export type Score = {
  bpm: number;
  /** One for each bar. */
  chords: readonly string[];
  parts: readonly Part[];
  duckedBy?: string;
};

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHAPES: Record<string, readonly number[]> = { "": [0, 4, 7], m: [0, 3, 7], sus4: [0, 5, 7], "5": [0, 7] };

const semitone = (letter: string, sign: string) => {
  const of = LETTERS[letter];
  if (of === undefined) throw new Error(`No note is called ${letter}`);
  return (of + (sign === "#" ? 1 : sign === "b" ? -1 : 0) + 12) % 12;
};

/** "F#4" as a MIDI number: C4 is 60. */
export function pitch(name: string): number {
  const [, letter = "", sign = "", octave = ""] = /^([A-G])([#b]?)(\d)$/.exec(name) ?? [];
  return semitone(letter, sign) + 12 * (Number(octave) + 1);
}

/** A chord's notes as places in the octave, the root first. */
export function chordTones(chord: string): readonly number[] {
  const [, letter = "", sign = "", shape = ""] = /^([A-G])([#b]?)(.*)$/.exec(chord) ?? [];
  const steps = SHAPES[shape];
  if (!steps) throw new Error(`No chord is called ${chord}`);
  return steps.map((step) => (semitone(letter, sign) + step) % 12);
}

/** A tune from bar `from` (the first is 1): bars parted by "|", each note as name:beats, "-" for silence. */
export function tune(from: number, text: string, velocity = 0.8, up = 0): Note[] {
  return text.split("|").flatMap((bar, b) => {
    let at = 0;
    const notes: Note[] = [];
    for (const word of bar.trim().split(/\s+/)) {
      const [name = "", long = ""] = word.split(":");
      const beats = Number(long);
      const start = (from - 1 + b) * BEATS + at;
      // The first of a bar leans a little, as a player does.
      if (name !== "-") notes.push({ at: start, beats, midi: pitch(name) + up, velocity: velocity * (at ? 0.9 : 1) });
      at += beats;
    }
    if (Math.abs(at - BEATS) > 1e-6) throw new Error(`Bar ${from + b} has ${at} beats: ${bar}`);
    return notes;
  });
}

/** From the first bar to the last, both counted from 1. */
export type Bars = readonly [first: number, last: number];

const words = (text: string) => text.trim().split(/\s+/);

/**
 * A figure that follows the chords, the bar split evenly among its words: a number is the chord's note counted up from its
 * root at or above `low`, "." silence, "!" after one an accent. Several figures take turns, a bar each.
 */
export function figure(
  chords: readonly string[],
  [first, last]: Bars,
  low: number,
  figures: readonly string[],
  velocity = 0.7,
  hold = 0.9,
): Note[] {
  const notes: Note[] = [];
  for (let bar = first; bar <= last; bar++) {
    const tones = chordTones(chords[bar - 1]!);
    const root = low + ((tones[0]! - (low % 12) + 12) % 12);
    const steps = words(figures[(bar - first) % figures.length]!);
    const beats = BEATS / steps.length;
    steps.forEach((step, i) => {
      if (step === ".") return;
      const count = Number.parseInt(step, 10);
      const midi =
        root + ((tones[count % tones.length]! - tones[0]! + 12) % 12) + 12 * Math.floor(count / tones.length);
      const loud = step.endsWith("!") ? 1.25 : 1;
      notes.push({
        at: (bar - 1) * BEATS + i * beats,
        beats: beats * hold,
        midi,
        velocity: Math.min(1, velocity * loud),
      });
    });
  }
  return notes;
}

/** Each bar's chord, held: the notes of it at or above `low`. */
export function held(chords: readonly string[], [first, last]: Bars, low: number, velocity = 0.6): Note[] {
  return chords.slice(first - 1, last).flatMap((chord, i) =>
    chordTones(chord).map((tone) => ({
      at: (first - 1 + i) * BEATS,
      beats: BEATS,
      midi: low + ((tone - (low % 12) + 12) % 12),
      velocity,
    })),
  );
}

const HITS: Record<string, number> = { X: 1, x: 0.72, o: 0.42 };
/** Drums: each text is a bar split evenly, X hard, x middling, o soft. They take turns, a bar each. */
export function drums([first, last]: Bars, midi: number, patterns: readonly string[]): Note[] {
  const notes: Note[] = [];
  for (let bar = first; bar <= last; bar++) {
    const pattern = patterns[(bar - first) % patterns.length]!.replaceAll(" ", "");
    [...pattern].forEach((mark, i) => {
      const velocity = HITS[mark];
      const beats = BEATS / pattern.length;
      if (velocity) notes.push({ at: (bar - 1) * BEATS + i * beats, beats, midi, velocity });
    });
  }
  return notes;
}

/** The notes of bars outside these. */
export const without = (notes: readonly Note[], ...bars: readonly number[]): Note[] =>
  notes.filter(({ at }) => !bars.includes(Math.floor(at / BEATS + 1e-6) + 1));
