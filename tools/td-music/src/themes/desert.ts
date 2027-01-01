// "Desert": for the dust town. An oud has the tune over frame drums and a drone, in the old scale on D with its flat
// second and sharp third (D Eb F# G A Bb C), and a reed flute answers. The boss's loop beats in threes and twos.
import { choir, contrabass, doum, growl, jingle, ney, oud, strings, taiko, tek } from "../instruments.ts";
import { drums, figure, held, type Note, type Score, tune, without } from "../score.ts";

const WALK = "D D Eb D D D Cm D Gm Gm Cm D Gm Eb Cm D D Eb D D".split(" ");
const BOSS = "D D D Eb D D Cm Eb Gm Cm D D Gm Eb Cm D D Eb D Eb D Cm Eb D".split(" ");

/** The drone: D and the A over it, each pair of bars a new bow that overlaps the last. */
const drone = (bars: number, velocity: number): Note[] =>
  Array.from({ length: bars / 2 }, (_, i) => [38, 45].map((midi) => ({ at: i * 8, beats: 8, midi, velocity }))).flat();

const TUNE = `D4:1 Eb4:.5 F#4:1 G4:.5 F#4:.5 Eb4:.5 | F#4:.5 Eb4:.5 D4:2 -:.5 A3:.5 | G4:1 Bb4:1 G4:.5 F#4:.5 Eb4:1 |
  F#4:.5 Eb4:.5 D4:1.5 C4:.5 D4:1 | D4:1 F#4:.5 A4:1 Bb4:.5 A4:.5 G4:.5 | F#4:.5 G4:.5 A4:2 -:1 |
  G4:1 Eb4:1 C4:1 Eb4:1 | D4:2 -:2`;
const ANSWER = `D5:1.5 C5:.5 Bb4:1 A4:1 | G4:3 A4:.5 Bb4:.5 | C5:1.5 Bb4:.5 C5:1 Eb5:1 | D5:3 -:1 |
  D5:1.5 Eb5:.5 D5:1 Bb4:1 | Bb4:1.5 A4:.5 G4:1 Bb4:1 | G4:1 Eb4:1 G4:1 C5:1 | A4:1.5 G4:.5 F#4:2`;
const LOW = `D3:.5 D3:.5 F#3:.5 Eb3:.5 D3:2 | Eb3:.5 Eb3:.5 Bb3:.5 G3:.5 Eb3:2 | D3:.5 D3:.5 F#3:.5 Eb3:.5 D3:2 |
  A3:.5 Bb3:.5 A3:.5 G3:.5 F#3:1 Eb3:1`;

export const desertWalk: Score = {
  bpm: 124,
  chords: WALK,
  parts: [
    {
      name: "oud",
      play: oud,
      pan: -0.15,
      level: -18,
      hall: 0.35,
      role: "tune",
      notes: [...tune(1, TUNE, 0.85), ...tune(17, LOW, 0.95)],
    },
    { name: "oud below", play: oud, pan: 0.2, level: -25, hall: 0.3, notes: tune(1, TUNE, 0.6, -12) },
    { name: "ney", play: ney, pan: 0.2, level: -23, hall: 0.75, role: "tune", notes: tune(9, ANSWER, 0.7) },
    {
      name: "second oud",
      play: oud,
      pan: 0.45,
      level: -25.5,
      hall: 0.35,
      notes: [
        ...figure(WALK, [1, 8], 50, [". 1 . 2 . 1 2 .", ". 1 . 2 1 . 2 1"], 0.5),
        ...figure(WALK, [9, 16], 50, ["0! 1 2 1 0 1 2! 1 0 1 2 1 3! 2 1 2"], 0.5),
        ...figure(WALK, [19, 20], 50, ["0 . 1 . 2 . 1 .", "0 1 2 1 0 1 2 1 0! 1 2 3! 2 3! 4! 5!"], 0.55),
      ],
    },
    { name: "drone", play: strings, wide: true, level: -28, hall: 0.5, notes: drone(20, 0.5) },
    {
      name: "strings",
      play: strings,
      wide: true,
      level: -28,
      hall: 0.6,
      notes: held(WALK, [9, 16], 57, 0.5),
    },
    {
      name: "bass",
      play: contrabass,
      level: -22,
      hall: 0.15,
      role: "bass",
      notes: figure(WALK, [1, 20], 33, ["0! . . 0 0 . . .", "0! . . 0 0 . 2 ."], 0.8, 0.9),
    },
    {
      name: "doum",
      play: doum,
      level: -20,
      hall: 0.3,
      notes: [
        ...without(drums([1, 20], 35, ["X.....o.X.......", "X.....o.X.....x."]), 8, 16, 20),
        ...drums([8, 8], 35, ["X.....x.X..x..x."]),
        ...drums([16, 16], 35, ["X..x..X...X.X..."]),
        ...drums([20, 20], 35, ["X..x..X..x..X.X."]),
      ],
    },
    {
      name: "tek",
      play: tek,
      pan: 0.25,
      level: -24,
      hall: 0.35,
      notes: [
        ...without(drums([1, 20], 60, ["..x..oo...o.x.oo", "..x..oo...o.x..o"]), 8, 16, 18, 20),
        ...drums([8, 8], 60, ["..x..oo.o.xoXoxo"]),
        ...drums([16, 16], 60, ["..x.oo..xx.xoxXX"]),
        ...drums([18, 18], 60, ["..x..oo.o.o.xoxo"]),
        ...drums([20, 20], 60, [".ox.oo.xx.xxoxXX"]),
      ],
    },
    {
      name: "jingles",
      play: jingle,
      pan: -0.4,
      level: -33,
      hall: 0.3,
      notes: [...drums([5, 16], 60, ["o.oox.ooo.oox.oo"]), ...drums([19, 20], 60, ["o.oox.ooo.oox.oo"])],
    },
  ],
};

const RIFF = `D3:1.5 F#3:1.5 Eb3:1 | D3:1.5 A3:1.5 G3:1 | D3:1.5 F#3:1.5 Eb3:1 | G3:1.5 F#3:.5 Eb3:2 |
  D3:1.5 F#3:1.5 G3:1 | A3:1.5 Bb3:1.5 A3:1 | G3:1.5 Eb3:1.5 C3:1 | Eb3:1 G3:1 Bb3:2`;
const RUN = `D4:.5 Eb4:.5 F#4:.5 Eb4:.5 D4:.5 Eb4:.5 F#4:.5 G4:.5 | G4:.5 F#4:.5 Eb4:.5 F#4:.5 G4:.5 A4:.5 Bb4:1 |
  A4:.5 G4:.5 F#4:.5 G4:.5 A4:.5 Bb4:.5 A4:1 | G4:1.5 F#4:.5 Eb4:2 |
  D4:.5 Eb4:.5 F#4:.5 Eb4:.5 D4:.5 Eb4:.5 F#4:.5 G4:.5 | Eb4:.5 D4:.5 C4:.5 D4:.5 Eb4:.5 F#4:.5 G4:1 |
  Bb4:1 G4:1 Eb4:1 G4:1 | F#4:2 -:2`;

export const desertBoss: Score = {
  bpm: 138,
  chords: BOSS,
  parts: [
    {
      name: "riff",
      play: oud,
      pan: -0.15,
      level: -18.5,
      hall: 0.3,
      role: "tune",
      notes: [...tune(1, RIFF, 1), ...tune(17, RUN, 0.95)],
    },
    { name: "riff below", play: growl, level: -21.5, hall: 0.2, notes: tune(1, RIFF, 0.8, -12) },
    {
      name: "low strings",
      play: strings,
      wide: true,
      level: -19.5,
      hall: 0.5,
      role: "tune",
      notes: tune(
        9,
        `D4:1.5 C4:.5 Bb3:2 | C4:1.5 Bb3:.5 G3:2 | A3:1.5 Bb3:.5 A3:1 F#3:1 | D4:3 Eb4:1 |
         D4:1.5 Eb4:.5 D4:1 Bb3:1 | G4:1.5 F#4:.5 Eb4:2 | Eb4:1.5 D4:.5 C4:1 G3:1 | A3:2 F#3:2`,
        0.9,
      ),
    },
    {
      name: "choir",
      play: choir,
      wide: true,
      level: -24,
      hall: 0.8,
      notes: [...held(BOSS, [5, 8], 57, 0.5), ...held(BOSS, [9, 24], 57, 0.75)],
    },
    {
      name: "second oud",
      play: oud,
      pan: 0.45,
      level: -25.5,
      hall: 0.3,
      notes: [
        ...figure(BOSS, [9, 16], 50, ["0! 1 2 0! 1 2 0! 1"], 0.65),
        ...figure(BOSS, [17, 24], 50, ["0! 1 2 1 0 1 2! 1 0 1 2 1 3! 2 1 2"], 0.55),
      ],
    },
    { name: "drone", play: strings, wide: true, level: -27, hall: 0.4, notes: drone(24, 0.6) },
    {
      name: "bass",
      play: contrabass,
      level: -21,
      hall: 0.15,
      role: "bass",
      notes: figure(BOSS, [1, 24], 33, ["0! . . 0! . . 0! .", "0! . . 0! . 0 0! ."], 0.9, 1.2),
    },
    {
      name: "great drums",
      play: taiko,
      wide: true,
      level: -19,
      hall: 0.5,
      notes: [
        ...without(drums([1, 24], 29, ["X.....X.....x...", "X.....X.....x.x."]), 8, 16, 24),
        ...drums([8, 8], 29, ["X.....X...x.XxXx"]),
        ...drums([16, 16], 29, ["X...X...X.X.XXXX"]),
        ...drums([24, 24], 29, ["X..X..X.X.X.XXXX"]),
      ],
    },
    {
      name: "doum",
      play: doum,
      pan: 0.1,
      level: -22.5,
      hall: 0.3,
      notes: [...drums([1, 16], 40, ["..o...xo..o.x..."]), ...drums([17, 24], 40, ["..o.o.xo..o.x.oo"])],
    },
    {
      name: "tek",
      play: tek,
      pan: 0.25,
      level: -23.5,
      hall: 0.35,
      notes: [
        ...drums([1, 8], 60, ["..oX..oo.Xooo.Xo"]),
        ...drums([9, 24], 60, ["o.oX.ooo.XooooXo", "o.oX.ooo.XoxoxXx"]),
      ],
    },
    {
      name: "jingles",
      play: jingle,
      pan: -0.4,
      level: -32,
      hall: 0.3,
      notes: drums([9, 24], 60, ["xooxooxoxooxooxo"]),
    },
  ],
};
