// "Machine": electronic, in A minor. A bass that never rests, a run of short notes over it, tight drums that the rest
// makes room for. The boss's loop has half as many beats of the drum and a bass that growls.
import { blip, choir, clap, cymbal, growl, jingle, kick, lead, machineBass, strings, taiko } from "../instruments.ts";
import { drums, figure, held, type Score, tune, without } from "../score.ts";

const WALK = "Am Am F G Am Am F E F G Am C Dm F E E Am Am F G Dm F E E".split(" ");
const BOSS = "Am Am Bb Am F Dm Bb E Am C Bb F Dm Bb E E Am Bb Am Bb F Dm E E".split(" ");

export const machineWalk: Score = {
  bpm: 140,
  chords: WALK,
  duckedBy: "kick",
  parts: [
    {
      name: "lead",
      play: lead,
      wide: true,
      level: -20.5,
      hall: 0.5,
      duck: 0.25,
      role: "tune",
      notes: [
        ...tune(
          5,
          `A4:.75 C5:.75 B4:.5 A4:1 E4:1 | A4:.75 C5:.75 D5:.5 E5:2 | F5:.75 E5:.75 D5:.5 C5:1 A4:1 | B4:2 G#4:2 |
           C5:1.5 D5:.5 C5:1 A4:1 | B4:1.5 C5:.5 D5:2 | E5:1.5 D5:.5 C5:1 A4:1 | G4:3 A4:1 |
           A4:.75 D5:.75 E5:.5 F5:1 D5:1 | C5:2 A4:2 | B4:2 E5:2 | G#4:3 -:1`,
          0.75,
        ),
        ...tune(
          21,
          "F5:.75 E5:.75 D5:.5 A4:1 D5:1 | C5:.75 D5:.75 C5:.5 A4:2 | B4:.75 C5:.75 B4:.5 G#4:2 | E4:2 G#4:1 B4:1",
          0.7,
        ),
      ],
    },
    {
      name: "run",
      play: blip,
      wide: true,
      level: -22.5,
      hall: 0.4,
      duck: 0.35,
      notes: [
        ...figure(WALK, [1, 8], 57, ["0! 1 2 3! 1 2 3! 1 0! 1 2 3! 1 2 4! 2"], 0.55),
        ...figure(WALK, [9, 16], 57, ["0! 2 1 3! 2 1 4! 2 3! 1 2 3! 2 1 5! 3"], 0.6),
        ...figure(WALK, [17, 20], 57, ["0! . 2 . 1 . 3! . 0 . 2 . 4! . 3 ."], 0.5),
        ...figure(WALK, [21, 24], 57, ["0! 1 2 3! 1 2 3! 1 0! 1 2 3! 1 2 4! 2"], 0.65),
      ],
    },
    {
      name: "pad",
      play: strings,
      wide: true,
      level: -27,
      hall: 0.6,
      duck: 0.5,
      notes: [...held(WALK, [9, 24], 57, 0.5)],
    },
    {
      name: "bass",
      play: machineBass,
      level: -20,
      hall: 0.05,
      duck: 0.55,
      role: "bass",
      notes: [
        ...figure(
          WALK,
          [1, 16],
          33,
          ["0! . 0 0 0! . 0 0 0! . 0 0 0! . 2 0", "0! . 0 0 0! . 0 0 0! . 0 2! . 0 3! 2"],
          0.75,
          0.8,
        ),
        ...figure(WALK, [17, 20], 33, ["0! . . . . . 0 . 0! . . . . . 2 ."], 0.6, 1.6),
        ...figure(WALK, [21, 24], 33, ["0! . 0 0 0! . 0 0 0! . 0 0 0! . 2 0"], 0.85, 0.8),
      ],
    },
    {
      name: "kick",
      play: kick,
      level: -20,
      hall: 0.04,
      notes: [
        ...without(drums([1, 24], 60, ["X...X...X...X..."]), 16, 17, 18, 19, 20, 24),
        ...drums([16, 16], 60, ["X...X...X......."]),
        ...drums([17, 20], 60, ["X.......X......."]),
        ...drums([24, 24], 60, ["X...X...X.x.X.x."]),
      ],
    },
    {
      name: "clap",
      play: clap,
      wide: true,
      level: -23,
      hall: 0.3,
      notes: [
        ...without(drums([1, 24], 60, ["....X.......X...", "....X.......X..o"]), 1, 2, 3, 4, 8, 16, 17, 18, 19, 20, 24),
        ...drums([4, 4], 60, ["............x.xX"]),
        ...drums([8, 8], 60, ["....X.......X.xx"]),
        ...drums([16, 16], 60, ["....X.......X..."]),
        ...drums([20, 20], 60, ["o...o...x.x.xxXX"]),
        ...drums([24, 24], 60, ["....X...o.x.xxXX"]),
      ],
    },
    {
      name: "hats",
      play: jingle,
      pan: 0.3,
      level: -30,
      hall: 0.12,
      notes: [
        ...drums([3, 8], 60, ["o.x.o.x.o.x.o.xo"]),
        ...drums([9, 16], 60, ["ooxoooxoooxoooxx"]),
        ...drums([19, 24], 60, ["ooxoooxoooxoooxx"]),
      ],
    },
    {
      name: "toms",
      play: taiko,
      wide: true,
      level: -25,
      hall: 0.4,
      notes: [...drums([16, 16], 43, ["..........x.X.xX"]), ...drums([17, 20], 43, ["...x..o...x..oo."])],
    },
    {
      name: "cymbal",
      play: cymbal,
      wide: true,
      level: -31,
      hall: 0.5,
      notes: drums([1, 24], 60, ["x", ".", ".", ".", ".", ".", ".", "."]),
    },
  ],
};

export const machineBoss: Score = {
  bpm: 140,
  chords: BOSS,
  duckedBy: "kick",
  parts: [
    {
      name: "lead",
      play: lead,
      wide: true,
      level: -19.5,
      hall: 0.45,
      duck: 0.25,
      role: "tune",
      notes: tune(
        1,
        `A3:.75 C4:.75 B3:.5 A3:2 | A3:.75 C4:.75 D4:.5 E4:2 | F4:.75 D4:.75 C4:.5 Bb3:2 | A3:3 -:1 |
         C4:.75 A3:.75 G3:.5 F3:2 | F4:.75 E4:.75 D4:.5 A3:2 | Bb3:1.5 C4:.5 D4:2 | E4:2 G#3:2 |
         E5:2 C5:2 | E5:3 D5:1 | D5:2 F5:2 | C5:3 A4:1 | A4:1 D5:1 F5:1 E5:1 | D5:2 Bb4:2 | B4:2 E5:2 | G#4:4 |
         A3:.75 C4:.75 B3:.5 A3:1 A3:1 | Bb3:.75 D4:.75 C4:.5 Bb3:1 Bb3:1 | C4:.75 E4:.75 D4:.5 C4:1 A3:1 |
         D4:.75 F4:.75 E4:.5 D4:2 | C4:2 A3:2 | A3:2 D4:2 | B3:2 E4:2 | G#3:2 -:2`,
        0.85,
      ),
    },
    {
      name: "choir",
      play: choir,
      wide: true,
      level: -24,
      hall: 0.8,
      duck: 0.3,
      notes: [...held(BOSS, [9, 16], 57, 0.8), ...held(BOSS, [21, 24], 57, 0.7)],
    },
    {
      name: "run",
      play: blip,
      wide: true,
      level: -25,
      hall: 0.4,
      duck: 0.35,
      notes: [
        ...figure(BOSS, [5, 8], 57, ["0! . 2 . 1 . 3! . 0 . 2 . 4! . 3 ."], 0.5),
        ...figure(BOSS, [9, 24], 57, ["0! 1 2 3! 1 2 3! 1 0! 1 2 3! 1 2 4! 2"], 0.55),
      ],
    },
    {
      name: "bass",
      play: growl,
      level: -19.5,
      hall: 0.06,
      duck: 0.5,
      role: "bass",
      notes: [
        ...figure(BOSS, [1, 8], 33, ["0! . 0 0! . 0 0! . 0! . 0 0 0! 0 2! ."], 0.85, 0.9),
        ...figure(BOSS, [9, 16], 33, ["0! . 0 0 0! . 0 0 0! . 0 0 0! . 2 0"], 0.75, 0.8),
        ...figure(BOSS, [17, 24], 33, ["0! 0 0 0! 0 0 0! 0 0! 0 0 0! 0 0 2! 3!"], 0.85, 0.8),
      ],
    },
    {
      name: "kick",
      play: kick,
      level: -19,
      hall: 0.05,
      notes: [
        ...without(drums([1, 16], 60, ["X.....X...x.....", "X.....X...x..x.."]), 8, 16),
        ...drums([8, 8], 60, ["X.....X...X.X.X."]),
        ...drums([16, 16], 60, ["X...X...X.X.X.X."]),
        ...without(drums([17, 24], 60, ["X...X...X...X.x."]), 24),
        ...drums([24, 24], 60, ["X.....X...X.XXXX"]),
      ],
    },
    {
      name: "clap",
      play: clap,
      wide: true,
      level: -21,
      hall: 0.4,
      notes: [
        ...drums([1, 16], 60, ["........X.......", "........X......o"]),
        ...drums([17, 24], 60, ["....X.......X...", "....X.......X.ox"]),
      ],
    },
    {
      name: "great drums",
      play: taiko,
      wide: true,
      level: -22,
      hall: 0.5,
      notes: [
        ...without(drums([1, 24], 31, ["X.....x.....x.o.", "X.....x...o.x.xo"]), 8, 16),
        ...drums([8, 8], 31, ["X..x..X.x.x.XxXX"]),
        ...drums([16, 16], 31, ["X.x.X.x.XxXxXXXX"]),
      ],
    },
    {
      name: "hats",
      play: jingle,
      pan: 0.3,
      level: -30,
      hall: 0.12,
      notes: drums([5, 24], 60, ["o.x.o.x.o.x.o.xo", "o.xoo.x.o.xoo.xx"]),
    },
    {
      name: "cymbal",
      play: cymbal,
      wide: true,
      level: -29,
      hall: 0.5,
      notes: drums([1, 24], 60, ["X", ".", ".", "."]),
    },
  ],
};
