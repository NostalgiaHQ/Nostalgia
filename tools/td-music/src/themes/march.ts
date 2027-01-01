// "March": an orchestra in D minor. Low strings drive, horns have the tune, large drums under both. The boss's loop has
// the same tune slower and lower, in trombones, with a choir behind it.
import { brass, choir, contrabass, cymbal, snare, spiccato, strings, taiko } from "../instruments.ts";
import { drums, figure, held, type Score, tune, without } from "../score.ts";

const WALK = "Dm Dm Bb C Dm Bb Gm A F C Gm Dm Bb C Asus4 A Dm Bb Gm A".split(" ");
const BOSS = "Dm Dm Eb Dm Bb Gm Eb A Dm C Bb A Gm Eb A A Dm Eb Dm A".split(" ");

export const marchWalk: Score = {
  bpm: 132,
  chords: WALK,
  parts: [
    {
      name: "horns",
      play: brass,
      wide: true,
      pan: -0.25,
      level: -19,
      hall: 0.55,
      role: "tune",
      notes: [
        ...tune(
          1,
          `D4:1.5 D4:.5 F4:1 A4:1 | A4:1.5 G4:.5 F4:1 E4:1 | F4:1.5 G4:.5 D4:2 | E4:1.5 F4:.5 G4:2 |
           D4:1.5 D4:.5 F4:1 A4:1 | D5:1.5 C5:.5 Bb4:1 A4:1 | Bb4:1.5 A4:.5 G4:1 F4:1 | E4:1 A4:1 C#5:2 |
           C5:1.5 Bb4:.5 A4:1 F4:1 | G4:1.5 A4:.5 G4:1 E4:1 | Bb4:1.5 C5:.5 D5:1 Bb4:1 | A4:3 -:1 |
           D5:1.5 D5:.5 F5:1 D5:1 | E5:1.5 D5:.5 C5:1 D5:1 | D5:3 D5:1 | C#5:3 -:1`,
          0.75,
        ),
        ...tune(19, "D4:1.5 D4:.5 G4:1 Bb4:1 | A4:3 -:1", 0.65),
      ],
    },
    {
      name: "high strings",
      play: strings,
      wide: true,
      pan: 0.15,
      level: -27,
      hall: 0.6,
      notes: [...held(WALK, [9, 16], 62), ...held(WALK, [19, 20], 62, 0.5)],
    },
    {
      name: "low spiccato",
      play: spiccato,
      wide: true,
      pan: 0.3,
      level: -20,
      hall: 0.3,
      notes: figure(WALK, [1, 20], 45, ["0! 0 0 2! 0 0 2! 1", "0! 0 0 2! 0 0 3! 2"], 0.68),
    },
    {
      name: "high spiccato",
      play: spiccato,
      wide: true,
      pan: -0.35,
      level: -25,
      hall: 0.4,
      notes: [
        ...figure(WALK, [5, 8], 57, [". . 0 1 . . 2 1 . . 0 1 2! . 1 ."], 0.55),
        ...figure(WALK, [9, 16], 57, ["0! 1 2 1 0 1 2! 1 0 1 2 1 3! 2 1 2"], 0.55),
        ...figure(
          WALK,
          [18, 20],
          57,
          ["0 . 1 . 0 . 2 .", "0 1 2 1 0 1 2 1", "0 1 2 1 0! 1 2 1 0! 1 2 3! 2 3! 4! 5!"],
          0.6,
        ),
      ],
    },
    {
      name: "basses",
      play: contrabass,
      level: -23,
      hall: 0.2,
      role: "bass",
      notes: figure(WALK, [1, 20], 33, ["0! . . 0 . . 0 .", "0! . . 0 . 0 2 ."], 0.75, 1.3),
    },
    {
      name: "taikos",
      play: taiko,
      wide: true,
      level: -20.5,
      hall: 0.5,
      notes: [
        ...without(drums([1, 20], 33, ["X..o..x...x.o...", "X..o..x...x.xo.."]), 8, 12, 16, 17, 20),
        ...drums([8, 8], 33, ["X..x..X.x.x.XxXx"]),
        ...drums([12, 12], 33, ["X..o..x...X..x.x"]),
        ...drums([16, 16], 33, ["X...X...X.X.XxXX"]),
        ...drums([17, 17], 33, ["X......o..o.o..."]),
        ...drums([20, 20], 33, ["X..x..X..xX.XxXX"]),
      ],
    },
    {
      name: "small taikos",
      play: taiko,
      pan: 0.45,
      level: -25,
      hall: 0.5,
      notes: [
        ...drums([5, 8], 45, ["..o.x..o..o.x.oo"]),
        ...drums([9, 16], 45, ["o.oox.oo.ooox.xo"]),
        ...drums([18, 20], 45, ["..o.x..o..o.x.oo"]),
      ],
    },
    {
      name: "field drum",
      play: snare,
      pan: -0.15,
      level: -29,
      hall: 0.45,
      notes: [
        ...drums([9, 16], 50, ["o.ooX.o.o.ooX.oo"]),
        ...drums([19, 20], 50, ["o.o.x.o.o.oox.oo", "oooooooxxxxxXXXX"]),
      ],
    },
    {
      name: "cymbal",
      play: cymbal,
      wide: true,
      level: -31,
      hall: 0.5,
      notes: drums([1, 16], 60, ["x", ".", ".", ".", ".", ".", ".", "."]),
    },
  ],
};

export const marchBoss: Score = {
  bpm: 116,
  chords: BOSS,
  parts: [
    {
      name: "trombones",
      play: brass,
      wide: true,
      pan: -0.1,
      level: -18,
      hall: 0.5,
      role: "tune",
      notes: [
        ...tune(
          1,
          `D3:1.5 D3:.5 F3:1 A3:1 | A3:3 G3:1 | G3:1.5 F3:.5 Eb3:2 | F3:1 E3:1 D3:2 |
           D4:1.5 C4:.5 Bb3:1 F3:1 | Bb3:1.5 A3:.5 G3:2 | G3:1.5 A3:.5 Bb3:1 G3:1 | A3:2 C#4:2`,
          0.95,
        ),
        ...tune(17, "D3:.5 D3:.5 D3:1 A3:2 | Eb3:.5 Eb3:.5 Eb3:1 Bb3:2 | D3:.5 D3:.5 F3:1 A3:2 | C#4:2 A3:2", 1),
      ],
    },
    {
      name: "horns",
      play: brass,
      wide: true,
      pan: -0.3,
      level: -20.5,
      hall: 0.6,
      role: "tune",
      notes: tune(
        9,
        `F4:2 D4:2 | E4:3 D4:1 | D4:2 F4:2 | E4:3 C#4:1 |
         D4:1.5 C4:.5 Bb3:1 D4:1 | G4:2 Eb4:1 F4:1 | E4:2 A4:2 | A4:2 C#4:2`,
        0.8,
      ),
    },
    {
      name: "choir",
      play: choir,
      wide: true,
      level: -23.5,
      hall: 0.8,
      notes: [...held(BOSS, [5, 8], 57, 0.5), ...held(BOSS, [9, 20], 57, 0.75)],
    },
    {
      name: "low spiccato",
      play: spiccato,
      wide: true,
      pan: 0.25,
      level: -21,
      hall: 0.3,
      notes: [
        ...figure(BOSS, [1, 8], 38, ["0! . 0 0 0! . 0 0 0! . 0 0 2! . 1 ."], 0.8),
        ...figure(BOSS, [9, 16], 38, ["0! 0 0 0 2! 0 0 0 0! 0 0 0 2! 0 1! 0"], 0.75),
        ...figure(BOSS, [17, 20], 38, ["0! 0 0! . . . 0 0 0! 0 0 0 2! 0 1! 0"], 0.85),
      ],
    },
    {
      name: "high spiccato",
      play: spiccato,
      wide: true,
      pan: -0.35,
      level: -25.5,
      hall: 0.4,
      notes: figure(BOSS, [9, 20], 57, ["0! 1 2 1 0 1 2 1 0! 1 2 1 3! 2 1 2"], 0.6),
    },
    {
      name: "basses",
      play: contrabass,
      level: -21,
      hall: 0.2,
      role: "bass",
      notes: [
        ...figure(BOSS, [1, 16], 33, ["0! . . 0 0 . 0 ."], 0.9, 1.3),
        ...figure(BOSS, [17, 20], 33, ["0! 0 0! . 0 . 0 ."], 0.95, 1.2),
      ],
    },
    {
      name: "great drums",
      play: taiko,
      wide: true,
      level: -18.5,
      hall: 0.6,
      notes: [
        ...without(drums([1, 20], 28, ["X.....x.X.......", "X.....x.X...x..."]), 8, 16, 20),
        ...drums([8, 8], 28, ["X...X...X.X.X.XX"]),
        ...drums([16, 16], 28, ["X...X...X.X.XxXX"]),
        ...drums([20, 20], 28, ["X..X..X.X.X.XXXX"]),
      ],
    },
    {
      name: "taikos",
      play: taiko,
      wide: true,
      pan: 0.3,
      level: -23.5,
      hall: 0.5,
      notes: [
        ...drums([1, 8], 40, ["..o.x.oo..o.x.xo"]),
        ...drums([9, 16], 40, ["o.oox.ooo.oox.xx"]),
        ...drums([17, 20], 40, ["X.X...oox.oox.xx"]),
      ],
    },
    {
      name: "field drum",
      play: snare,
      pan: -0.15,
      level: -28,
      hall: 0.5,
      notes: drums([9, 20], 50, ["....X.oo....X.oo", "....X.oo..ooX.xx"]),
    },
    {
      name: "cymbal",
      play: cymbal,
      wide: true,
      level: -29,
      hall: 0.5,
      notes: drums([1, 20], 60, ["X", ".", ".", "."]),
    },
  ],
};
