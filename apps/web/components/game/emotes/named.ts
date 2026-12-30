// The named pictures (`:bomb:`), each in one mode or more (lib/shared/emotes NAMED).
import type { NamedEmote } from "@/lib/shared/emotes";
import { box, circle, cord, flat, INK, inked, line, type Drawing } from "./draw";

export const NAMED_ART: Readonly<Record<NamedEmote, Drawing>> = {
  bomb: [
    inked("M3 13h20v15H3z", "#5d6b3a"),
    inked("M6 16h10v5H6z", "#1d2a1a"),
    line("M7.5 18.5h7", "#ff4b3a", 2, "2 1"),
    inked("M18.5 16h2.5v2.5h-2.5zM18.5 21h2.5v2.5h-2.5z", "#e2c14a"),
    ...cord("M20 13c0-6 4-7 6-7", "#e5483a", 1.6),
    inked("M27 0l1.3 3.5L32 4l-3 2.5.8 3.5-3-2-3 1.5 1-3.5L22 3.5l3.7-.3z", "#ffd23f"),
  ],
  defuse: [
    ...cord("M12 3c0 7 8 10 8 15", "#aeb6c0", 3.4),
    ...cord("M20 3c0 7-8 10-8 15", "#d5dbe2", 3.4),
    ...cord("M20 18c2 3 3 7 2 11", "#3f86ee", 4),
    ...cord("M12 18c-2 3-3 7-2 11", "#3f86ee", 4),
    flat(circle(16, 13.5, 1.8), INK),
  ],
  headshot: [
    inked("M4 13C4 6 9 2 16 2s12 4 12 11c0 5-2 7-5 8v6c0 2-1 3-3 3h-8c-2 0-3-1-3-3v-6c-3-1-5-3-5-8z", "#f3ead2"),
    flat(circle(11, 14, 3.4), INK),
    flat(circle(21, 14, 3.4), INK),
    flat("M16 18l-1.8 3.5h3.6z", INK),
    line("M13 25v4M16 25v4M19 25v4", INK, 1.3),
    line(circle(21, 14, 7), "#ff3b28", 2.4),
    line("M21 4v6M21 18v6M11 14h6M25 14h6", "#ff3b28", 2.4),
  ],
  flash: [
    inked("M16 0l3 9 8-5-4 8 9 3-9 3 5 8-8-4-4 10-3-10-9 5 5-9-9-3 9-3-5-8 9 5z", "#fff7c2"),
    flat(circle(16, 15.5, 5), "#fff"),
  ],
  brains: [
    inked("M4 18c-4-3-2-8 1-9 0-5 6-7 9-5 3-3 9-1 9 2 5 0 8 5 6 9 2 4-1 8-5 8-1 4-7 5-9 2-4 3-10 0-11-7z", "#f08a9c"),
    line("M16 5v20M9 10c3 0 3 4 1 5M8 20c1-2 4-2 5 0M23 9c-3 0-4 3-2 5M25 19c-2-2-5-1-5 2", "#b34a62", 1.7),
  ],
  bite: [
    inked("M2 8c4-5 24-5 28 0 1 8-2 18-14 20C4 26 1 16 2 8z", "#7a1f1c"),
    inked("M4 9h24l-3 7-3-5-3 6-3-6-3 6-3-6-3 5z", "#fff8e6"),
    inked("M8 23l2-4 3 5 3-5 3 5 3-5 2 4c-3 3-13 3-16 0z", "#fff8e6"),
  ],
  nemesis: [
    inked("M7 11C1 10 0 5 1.5 0 4 4 7 4 11 5zM25 11c6-1 7-6 5.5-11C28 4 25 4 21 5z", "#54202a"),
    inked("M5 15C5 8 9 4 16 4s11 4 11 11-3 9-4 15H9C8 24 5 22 5 15z", "#c22f3c"),
    flat("M8 13l6 3-1 3c-3 0-5-2-5-6zM24 13l-6 3 1 3c3 0 5-2 5-6z", "#ffe34d"),
    line("M11 24l2 3 1.5-3 1.5 3 1.5-3 1.5 3 2-3", INK, 1.7),
  ],
  cure: [
    ...cord("M3 29l5-5", "#d5dbe2", 1.5),
    inked("M7 19l12-12 6 6-12 12H7z", "#e9f7ff"),
    inked("M7 19l5-5 6 6-5 5H7z", "#46d17a"),
    ...cord("M17 5l10 10", "#8d97a3", 2.2),
    ...cord("M22 10l6-6M25 1l6 6", "#8d97a3", 2.2),
  ],
  magic: [
    inked("M16 0l3.5 11.5L32 16l-12.5 4L16 32l-3.5-12L0 16l12.5-4.5z", "#b07cff"),
    flat("M16 8l1.7 6.3L24 16l-6.3 1.7L16 24l-1.7-6.3L8 16l6.3-1.7z", "#f3e6ff"),
  ],
  potion: [
    inked("M12 3h8v8c5 2 8 6 8 11 0 6-5 9-12 9S4 28 4 22c0-5 3-9 8-11z", "#dff1ff"),
    flat("M5.5 20h21c1 6-3 9.5-10.5 9.5S4.5 26 5.5 20z", "#e23c5a"),
    flat(circle(12, 24, 1.7), "#ff9db0"),
    flat(circle(19, 22.5, 1.2), "#ff9db0"),
    inked("M11 1h10v4H11z", "#a0703e"),
  ],
  sword: [
    inked("M29 2l-1 8L14 24l-6-6L22 4z", "#dfe6ee"),
    line("M26 5L11 20", "#98a5b5", 1.5),
    ...cord("M5 16l11 11", "#e9b93c", 2.6),
    ...cord("M9.5 22.5L4 28", "#8a5a2e", 3),
  ],
  frost: [
    ...cord("M16 2v28M4 9l24 14M28 9L4 23", "#a7e6ff", 2.4),
    ...cord("M12 4l4 4 4-4M12 28l4-4 4 4", "#a7e6ff", 1.6),
  ],
  respawn: [...cord("M26 10A12 12 0 1 0 28 18", "#5fe07a", 3.4), inked("M29 2v11H18z", "#5fe07a")],
  ammo: [
    inked("M4 11c0-5 2-8 3.5-9.5C9 3 11 6 11 11z", "#c9683a"),
    inked("M4 11h7v18h-7z", "#e9b93c"),
    inked("M12.5 11c0-5 2-8 3.5-9.5C17.5 3 19.5 6 19.5 11z", "#c9683a"),
    inked("M12.5 11h7v18h-7z", "#e9b93c"),
    inked("M21 11c0-5 2-8 3.5-9.5C26 3 28 6 28 11z", "#c9683a"),
    inked("M21 11h7v18h-7z", "#e9b93c"),
  ],
  knife: [
    inked("M30 2c1 8-5 15-14 19l-5-5z", "#dfe6ee"),
    line("M28 5L14 18", "#98a5b5", 1.4),
    ...cord("M12 17l3 4", "#5c6068", 2.6),
    ...cord("M11 21l-7 7", "#6f7a45", 4),
  ],
  levelup: [...cord("M5 17L16 6l11 11", "#5fe07a", 4), ...cord("M5 27l11-11 11 11", "#ffd23f", 4)],
  crown: [
    inked("M3 27L1 8l8 6 7-11 7 11 8-6-2 19z", "#ffc31f"),
    flat(circle(16, 19, 2.6), "#e23c3c"),
    flat(circle(8.5, 21, 1.7), "#4aa8ff"),
    flat(circle(23.5, 21, 1.7), "#4aa8ff"),
  ],
  steal: [
    inked("M12 10C4 14 2 20 4 26c2 5 20 5 23 0 2-6-1-12-8-16z", "#c79a5b"),
    inked("M10 3c4 2 8 2 12 0l-3 7h-7z", "#c79a5b"),
    line("M11 10h10", "#7a2a1c", 2.6),
    line("M19 16c-5-2-7 2-3 3.5s2 5-3.5 3M15.7 14v11.5", "#3b2a12", 2),
  ],
  rocket: [
    inked("M9 21l-7 1 6-9 5 1zM11 23l-1 7 9-6-1-5z", "#e5483a"),
    inked("M30 2C21 2 14 7 9 17l6 6C25 18 30 11 30 2z", "#e8ebf0"),
    inked(circle(21, 11, 3), "#3f86ee", 1.3),
    inked("M8 20c-4 1-6 5-6 10 5 0 9-2 10-6z", "#ffb21c"),
  ],
  rail: [
    ...cord("M2 30L30 2", "#eafff0", 2.2),
    line("M3 23c4-3 7 0 5 5M9 17c4-3 7 0 5 5M15 11c4-3 7 0 5 5M21 5c4-3 7 0 5 5", INK, 4),
    line("M3 23c4-3 7 0 5 5M9 17c4-3 7 0 5 5M15 11c4-3 7 0 5 5M21 5c4-3 7 0 5 5", "#3df25a", 2.2),
  ],
  quad: [
    inked(circle(16, 16, 15), "#3a5be8"),
    flat(circle(16, 16, 11.5), "#6f92ff"),
    line("M7 12l6 8M13 12l-6 8M21.5 10l-5.5 8h9M22.5 13.5V22", "#fff", 2.8),
  ],
  gib: [
    inked(
      "M15 3c3-3 6 1 5 5 4-3 9-1 7 3 4 0 5 5 1 6 3 4-1 8-5 6 1 5-4 7-7 3-2 4-8 3-7-2-5 2-8-3-5-6-4-1-4-6 1-6-3-5 2-8 6-6 0-3 2-5 4-3z",
      "#c8242b",
    ),
    line("M9 11c1-2 3-2.5 4-2", "#ff8b84", 2),
    ...cord("M11.5 20l8.5-6M10.5 18.5h.1M13 21.5h.1M18.8 12.5h.1M21.5 15.5h.1", "#fff3dc", 2.6),
  ],
  armor: [
    inked("M9 3l3 3h8l3-3 7 5-3 7v12c-6 4-16 4-22 0V15L2 8z", "#e5483a"),
    inked("M10 13h12v8l-6 4-6-4z", "#ffc93c"),
  ],
  cover: [inked("M16 2l12 4v9c0 8-5 12.5-12 15C9 27.5 4 23 4 15V6z", "#3f86ee"), line("M9 16l5 5 9-10", "#fff", 3.4)],
  gg: [
    inked("M4 5h24c2 0 3 1 3 3v12c0 2-1 3-3 3H15l-7 7v-7H4c-2 0-3-1-3-3V8c0-2 1-3 3-3z", "#ffc31f"),
    line("M13 11c-5-2.5-8 0-8 3s3 5.5 8 3v-3h-3M26 11c-5-2.5-8 0-8 3s3 5.5 8 3v-3h-3", INK, 2.4),
  ],
  mega: [
    inked(circle(16, 16, 15), "#2f6fd1"),
    line("M16 7v18M7 16h18", "#fff", 6),
    line("M16 7v18M7 16h18", "#5fc8ff", 2.2),
  ],
  clock: [inked(circle(16, 17, 13.5), "#fff8e6", 2.6), line("M16 9v8l6 3", "#e5483a", 2.8), line("M12 1.5h8", INK, 3)],
  flag: [
    ...cord("M7 3v27", "#d5dbe2", 2),
    inked("M9 4c6-3 10 3 18 0v13c-8 3-12-3-18 0z", "#e5483a"),
    line("M12 7c4-1 7 1.5 12 1", "#ff9d8f", 1.8),
  ],
  capture: [
    ...cord("M7 3v27", "#d5dbe2", 2),
    inked("M9 4c6-3 10 3 18 0v13c-8 3-12-3-18 0z", "#3f86ee"),
    inked("M23 15l2.3 5 5.5.6-4.1 3.7 1.2 5.4L23 27l-4.9 2.7 1.2-5.4-4.1-3.7 5.5-.6z", "#ffc31f"),
  ],
  defend: [
    inked("M16 2l12 4v9c0 8-5 12.5-12 15C9 27.5 4 23 4 15V6z", "#7c8794"),
    line("M11 8v15", "#fff", 2),
    flat("M12 8c4-2 6 2 11 0v7c-5 2-7-2-11 0z", "#e5483a"),
  ],
  crowbar: [...cord("M5 29L22 10c3-4 7-3 7 1", "#d8392b", 3.6), ...cord("M27 13l2 2M3 27l4 4", "#d5dbe2", 1.6)],
  zap: [inked("M19 1L6 18h8l-3 13 15-19h-9z", "#ffe34d")],
  medkit: [
    inked("M11 8V4h10v4", "#8d97a3"),
    inked("M3 8h26v20H3z", "#f4f6f8"),
    line("M16 12v12M10 18h12", "#2fa85a", 5),
  ],
  alien: [
    inked("M16 1C6 1 2 7 3 14c1 6 6 9 8 13 1 3 3 4 5 4s4-1 5-4c2-4 7-7 8-13 1-7-3-13-13-13z", "#8fd34a"),
    flat("M7 13c4 0 7 3 7 7-4 0-7-3-7-7zM25 13c-4 0-7 3-7 7 4 0 7-3 7-7z", INK),
    line("M14 26h4", INK, 1.6),
  ],
  battery: [
    inked("M12 1h8v4h-8z", "#8d97a3"),
    inked("M7 5h18v26H7z", "#ffb62e"),
    inked("M18 9l-7 10h4.5L14 27l7-10h-4.5z", "#fff8e6"),
  ],
  beam: [
    ...cord("M1 16h30", "#5ff0ff", 5),
    line("M1 16h30", "#fff", 2.2),
    inked("M23 6l2 7 7 3-7 3-2 7-2-7-7-3 7-3z", "#c7f04a"),
    flat(circle(23, 16, 2.5), "#fff"),
  ],
  charge: [
    line("M27 25A14 14 0 1 0 5 25", INK, 6.5),
    line("M27 25A14 14 0 1 0 5 25", "#4d525a", 4),
    line("M25 8A14 14 0 0 0 5 25", "#c7f04a", 4),
    inked("M18.5 9L10 21h5.5l-2 9L23 18h-6z", "#ffe34d"),
  ],
  heart: [
    inked(
      "M16 29C6 22 2 17 2 11c0-5 4-7.5 7.5-7.5 3 0 5 1.5 6.5 4 1.5-2.5 3.5-4 6.5-4C26 3.5 30 6 30 11c0 6-4 11-14 18z",
      "#e5304a",
    ),
    line("M7 11c0-2 1.3-3 3-3", "#ffb0bb", 2.2),
  ],
  skull: [
    inked("M4 13C4 6 9 2 16 2s12 4 12 11c0 5-2 7-5 8v6c0 2-1 3-3 3h-8c-2 0-3-1-3-3v-6c-3-1-5-3-5-8z", "#f3ead2"),
    flat(circle(11, 14, 3.4), INK),
    flat(circle(21, 14, 3.4), INK),
    flat("M16 18l-1.8 3.5h3.6z", INK),
    line("M13 25v4M16 25v4M19 25v4", INK, 1.3),
  ],
  last: [inked(circle(16, 16, 15), "#ffb62e"), line("M11.5 11.5L17 7v18M11.5 25h11", INK, 3.8)],
  satchel: [
    line("M11 9C11 1 21 1 21 9", INK, 1.4),
    inked("M3 9h26l-2 20H5z", "#8a6a3e"),
    inked("M3 9h26l-1 9c-8 2-16 2-24 0z", "#a88450"),
    flat(box(12, 15, 8, 6), INK),
    flat(circle(16, 18, 1.8), "#ff3b28"),
  ],
  jump: [
    inked("M9 2h9v13l9 4c3 1 3 6 1 6H9z", "#5c6068"),
    inked("M9 21h20v4H9z", "#ffb62e"),
    ...cord("M3 14v14M6 27v3", "#5ff0ff", 2),
    inked("M12 25h5l-2.5 7z", "#ff8a1f"),
  ],
};
