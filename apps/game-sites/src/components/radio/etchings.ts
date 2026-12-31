// The six maps as small engravings of ours: what each is about, not what it looks like. On 118 x 82, in the text's colour.
import type { EtMap } from "../../lib/etMaps";

const line = (d: string): string => `<path d="${d}"/>`;
const tint = (d: string, opacity = 0.2): string =>
  `<path fill="currentColor" stroke="none" opacity="${opacity}" d="${d}"/>`;
const wheels = [19, 31, 43, 75, 87, 99].map((x) => `<circle cx="${x}" cy="64.5" r="5"/>`).join("");

export const ETCHINGS: Readonly<Record<EtMap, string>> = {
  oasis:
    '<circle cx="94" cy="19" r="7"/>' +
    tint("M66 38h30v30H87V56a6 6 0 0 0-12 0v12h-9z") +
    line(
      "M8 68h102M40 68c1-14 0-24-4-34M36 34c-8-6-16-5-21 2M36 34c-9-1-14 4-15 12M36 34c-2-8-8-13-16-12M36 34c3-9 10-12 18-9M36 34c8-3 15 0 17 7M36 34c5 2 8 8 7 15M66 68V38l5-4 5 4 5-4 5 4 5-4 5 4v30M75 68V56a6 6 0 0 1 12 0v12M69 46h4M89 46h4",
    ),
  battery:
    tint("M20 68V44l10-10h30v34z") +
    line(
      "M20 68V44l10-10h30v34M8 68h64M60 40l36-15 3 7-39 17M96 25l5-2 4 9-6 2M30 34v-6h16v6M27 52h12v7H27zM76 68c4-5 8-5 12 0 4-5 8-5 12 0 3-3 6-4 10-2M84 58c3-3 6-3 9 0",
    ),
  goldrush:
    tint("M17 68l6-17h28l6 17zM61 68l6-17h28l6 17zM39 51l6-17h28l6 17z", 0.28) +
    line(
      "M10 68h98M17 68l6-17h28l6 17M61 68l6-17h28l6 17M39 51l6-17h28l6 17zM23 51l4-5h15M95 51l-4-5H76M45 34l4-5h20l4 5M29 60h16M73 60h16M51 43h16M88 28v-9M95 32l6-6M81 32l-6-6",
    ),
  radar:
    tint("M37 14c-5 20 10 34 30 28C62 27 49 15 37 14z", 0.28) +
    line(
      "M10 68h98M48 68l8-24 8 24M51 59h10M56 44v-5M37 14c-5 20 10 34 30 28M37 14c12 1 25 13 30 28M37 14l30 28M52 28l8-9M73 26a13 13 0 0 0-12-13M82 26A22 22 0 0 0 62 4.5",
    ),
  railgun:
    wheels +
    tint("M20 57v-6l10-4h12l6-13h14l8 13h18l10 4v6z", 0.24) +
    line(
      "M4 71h110M10 75v-4M24 75v-4M38 75v-4M52 75v-4M66 75v-4M80 75v-4M94 75v-4M108 75v-4M14 57h34M70 57h34M20 57v-6l10-4h58l10 4v6M42 47l6-13h14l8 13M50 40 106 10l4 7-54 29M40 40l10-5M97 15l4 7",
    ),
  fueldump:
    tint("M18 40v28h22V40zM44 40v28h22V40zM31 14v22h22V14z", 0.22) +
    line(
      "M8 68h102M18 68V40c0-3 22-3 22 0v28M18 49c5 2 17 2 22 0M18 58c5 2 17 2 22 0M44 68V40c0-3 22-3 22 0v28M44 49c5 2 17 2 22 0M44 58c5 2 17 2 22 0M31 36V14c0-3 22-3 22 0v22M31 22c5 2 17 2 22 0M31 30c5 2 17 2 22 0M18 40c5 2 17 2 22 0M44 40c5 2 17 2 22 0M31 14c5 2 17 2 22 0M74 68V46l16-10 16 10v22M83 68V55h14v13",
    ),
};
