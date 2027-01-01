import { describe, expect, it } from "vitest";
import { TD_MUSIC, type TdTheme } from "../../../packages/protocol/src/towerDefence/music.ts";
import { alone, oud } from "./instruments.ts";
import { loudness } from "./loudness.ts";
import { addRound, hall, limit, loopSamples, withOneMoreBar } from "./mixer.ts";
import { BEATS, chordTones, figure, type Note, type Part, pitch, type Score, tune } from "./score.ts";
import { RATE, sound } from "./synth.ts";
import { MOMENTS, THEMES } from "./themes/index.ts";

const scores = (Object.keys(THEMES) as TdTheme[]).flatMap((theme) =>
  MOMENTS.map((moment) => ({ theme, moment, name: `${theme} ${moment}`, score: THEMES[theme][moment] })),
);
const chordAt = ({ chords }: Score, at: number) => chordTones(chords[Math.floor(at / BEATS + 1e-6)]!);
const of = (score: Score, role: Part["role"]) => score.parts.filter((part) => part.role === role);
const tone = (hz: number, seconds: number, strength: number) =>
  sound(seconds, (t) => strength * Math.sin(2 * Math.PI * hz * t));

describe("the notes", () => {
  it("reads names, chords, tunes and figures", () => {
    expect([pitch("C4"), pitch("F#3"), pitch("Bb4")]).toEqual([60, 54, 70]);
    expect(chordTones("Gm")).toEqual([7, 10, 2]);
    expect(tune(3, "D4:3 -:1").map(({ at, midi }) => [at, midi])).toEqual([[8, 62]]);
    expect(() => tune(1, "D4:3")).toThrow("Bar 1 has 3 beats");
    expect(figure(["Dm"], [1, 1], 50, ["0 1 2 3"]).map(({ midi }) => midi)).toEqual([50, 53, 57, 62]);
  });

  it.each(scores)(
    "$name: the tune sits on the chord at each half bar, or hangs over from the note before",
    ({ score }) => {
      for (const { notes, name } of of(score, "tune")) {
        const inTurn = notes.toSorted((a, b) => a.at - b.at);
        const wrong = inTurn.filter((note, i) => {
          if (note.at % 2 || chordAt(score, note.at).includes(note.midi % 12)) return false;
          const [before, after] = [inTurn[i - 1], inTurn[i + 1]];
          return before?.midi !== note.midi || Math.abs((after?.midi ?? 99) - note.midi) > 2;
        });
        expect(wrong, name).toEqual([]);
      }
    },
  );

  it.each(scores)("$name: the bass begins every bar on the chord's root", ({ score }) => {
    const starts = of(score, "bass").flatMap(({ notes }) => notes.filter(({ at }) => at % BEATS === 0));
    expect(starts).toHaveLength(score.chords.length);
    for (const note of starts) expect(note.midi % 12).toBe(chordAt(score, note.at)[0]);
  });

  it.each(scores)("$name: every part keeps inside the loop, and no note's pitch is out of reach", ({ score }) => {
    const beats = score.chords.length * BEATS;
    const all: Note[] = score.parts.flatMap(({ notes }) => [...notes]);
    expect(all.every(({ at, midi }) => at >= 0 && at < beats && midi >= 26 && midi <= 88)).toBe(true);
  });
});

describe("the loop", () => {
  it.each(scores)("$name: is as long as the game is told", ({ theme, moment, score }) => {
    const { loop } = TD_MUSIC[theme][moment];
    expect(loop * RATE).toBeCloseTo(loopSamples(score), 3);
    expect(loop).toBeGreaterThan(32);
    expect(loop).toBeLessThan(48);
  });

  it("carries what rings on past its end into its start", () => {
    const loop = new Float32Array(10);
    addRound(loop, Float32Array.of(1, 2, 3, 4), 8, 1);
    expect([...loop]).toEqual([3, 4, 0, 0, 0, 0, 0, 0, 1, 2]);
  });

  it("joins without a step in the hall and the limiter", () => {
    // A whole number of waves, so that only what the hall and the limiter do could show at the join.
    const hum = tone(220, 1, 0.9);
    const echo = hall([hum, hum], 0.5, 4000);
    const [left] = limit([hum.map((x, i) => x + echo[0][i]!), hum], 0.5);
    const step = (i: number) => Math.abs(left[(i + 1) % left.length]! - left[i]!);
    const most = Math.max(...Array.from({ length: left.length - 1 }, (_, i) => step(i)));
    expect(step(left.length - 1)).toBeLessThanOrEqual(most * 1.05);
    expect(Math.max(...left)).toBeLessThanOrEqual(0.5 + 1e-4);
  });

  it("goes on for a bar as it began", () => {
    const loop = Float32Array.from({ length: 8 }, (_, i) => i);
    const [left] = withOneMoreBar([loop, loop], 4);
    expect([...left]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0, 1]);
  });
});

describe("the sound", () => {
  it("measures a tone as the standard says: 997 Hz at full strength on one side is -3.01 LUFS", () => {
    const one = tone(997, 3, 1);
    expect(loudness([one, new Float32Array(one.length)])).toBeCloseTo(-3.01, 1);
    expect(loudness([one.map((x) => x / 10), new Float32Array(one.length)])).toBeCloseTo(-23.01, 1);
  });

  it("plucks a string at its pitch, and the same way each time", () => {
    const pluck = alone(oud, { hz: 220, seconds: 1, velocity: 0.8 });
    expect(alone(oud, { hz: 220, seconds: 1, velocity: 0.8 })).toEqual(pluck);
    const like = (gap: number) => {
      let sum = 0;
      for (let i = 4000; i < 20000; i++) sum += pluck[i]! * pluck[i + gap]!;
      return sum;
    };
    const gaps = Array.from({ length: 60 }, (_, i) => i + 170);
    const best = gaps.reduce((a, b) => (like(b) > like(a) ? b : a));
    expect(RATE / best).toBeGreaterThan(218);
    expect(RATE / best).toBeLessThan(222);
  });
});
