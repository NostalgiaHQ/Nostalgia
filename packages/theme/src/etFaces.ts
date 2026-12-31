// Enemy Territory's soldiers: a face for each class, drawn like an old photograph. The headgear tells the class, and the
// uniform the side: the same five faces under round helmets in brown, or under flared ones and peaked caps in grey. Our
// own drawings on 64 x 64, shown from the chest up; whoever shows one cuts it to a circle. The grey uniforms bear no sign
// of their time, and must not get one.

export type EtClass = "soldier" | "medic" | "engineer" | "fieldops" | "covertops";
export type EtSide = "allies" | "axis";

/** What a face is coloured with. */
type Tones = { cloth: string; fold: string; metal: string; shine: string; edge: string; collar: string };
const TONES: Readonly<Record<EtSide, Tones>> = {
  allies: {
    cloth: "#6a5d3c",
    fold: "#574b2f",
    metal: "#7d7048",
    shine: "#a39465",
    edge: "#4a3f27",
    collar: "#7d7048",
  },
  axis: { cloth: "#62665b", fold: "#4d5148", metal: "#6b7065", shine: "#959a8c", edge: "#3c4038", collar: "#383c34" },
};
const SKIN = { light: "#e2c598", shade: "#b98f5e", lips: "#7a5230", nose: "#8f6a40" };
const DARK = "#2b2113";
const PALE = "#f3e6c6";
const SHADOW = "rgb(43 33 19 / 55%)";

const fill = (d: string, colour: string): string => `<path fill="${colour}" d="${d}"/>`;
const line = (d: string, colour: string, width: number): string =>
  `<path fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const dot = (cx: number, cy: number, r: number, colour: string): string =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${colour}"/>`;

const GROUND = `<rect width="64" height="64" fill="#8d7a50"/>${fill("M36 0h28v64H28z", "#6f5f3d")}`;
const body = ({ cloth, fold, collar }: Tones): string =>
  fill("M2 66C4 54 14 49 25 47h14c11 2 21 7 23 19z", cloth) +
  fill("M39 47c11 2 21 7 23 19H43z", fold) +
  fill("M25.5 38h13v10c-2 4-4.5 5.5-6.5 5.5s-4.5-1.5-6.5-5.5z", SKIN.shade) +
  fill("M24.5 45.5 32 54l-5.5 6-7-12zM39.5 45.5 32 54l5.5 6 7-12z", collar);
const head = (brow: number): string =>
  fill("M19 29.5c0-2 2.5-2 3 0v6c-2 .5-3-3-3-6zM45 29.5c0-2-2.5-2-3 0v6c2 .5 3-3 3-6z", SKIN.shade) +
  fill("M21 22h22v13c0 7.5-6 14-11 14s-11-6.5-11-14z", SKIN.light) +
  fill("M36 22h7v13c0 7.5-6 14-11 14 4-4 5-9 4.5-14z", SKIN.shade) +
  line("M25 29.3l4.5.3M34.5 29.6l4.5-.3", DARK, brow) +
  dot(27.5, 32.5, 1.4, DARK) +
  dot(36.5, 32.5, 1.4, DARK) +
  line("M32 32.5l-1.2 5h2", SKIN.nose, 1.2) +
  line("M29 42.5h6", SKIN.lips, 1.5);

/* What tells a class whatever they wear. */
const STUBBLE =
  fill("M23 38c1 5.5 5 10.5 9 10.5s8-5 9-10.5c-2.5 2.5-5 2-9 2s-6.5.5-9-2z", "rgb(60 42 22 / 38%)") +
  line("M29 42.5h6", "#5d3d22", 1.5);
const MOUSTACHE = fill("M26.5 40.5c1.5-2.2 4-2.2 5.5-1 1.5-1.2 4-1.2 5.5 1-2.5.8-4 .4-5.5.2-1.5.2-3 .6-5.5-.2z", DARK);
const PAINT = fill("M23 35.5l6.5 1-.3 2.3-6-.8zM41 35.5l-6.5 1 .3 2.3 6-.8z", "rgb(43 33 19 / 62%)");
const GOGGLES =
  line("M13.5 21.5c11-3.5 26-3.5 37 0", DARK, 3) +
  `<g fill="#cfe0dc" stroke="${DARK}" stroke-width="2"><circle cx="25.5" cy="18.5" r="5.2"/><circle cx="38.5" cy="18.5" r="5.2"/></g>` +
  line("M23.5 17.5l2-2M36.5 17.5l2-2", "#fff", 1.3);
const NET = line("M17 21l17-14M22 25 43 9M31 24.5 48 15M20 11l12 13.5M28 6.5l15 18.5M38 7l12 14", SHADOW, 1);
const CROSS = fill("M29.2 9.5h5.6v3.7h3.7v5.6h-3.7v3.7h-5.6v-3.7h-3.7v-5.6h3.7z", PALE);
/** Medicine on a grey helmet has its cross inside a disc: a bare one is the Axis' own sign. */
const CROSS_DISC =
  dot(32, 15, 7, PALE) + fill("M30.2 10.5h3.6v2.7h2.7v3.6h-2.7v2.7h-3.6v-2.7h-2.7v-3.6h2.7z", "#4d5148");

/* Round helmets, a crushed cap, a knitted one. */
const strap = ({ edge }: Tones): string => line("M20.5 27 24 43.5l4 5M43.5 27 40 43.5l-4 5", edge, 1.7);
const roundHelmet = (tones: Tones): string =>
  strap(tones) +
  fill("M12.5 28C13 12.5 22 5.5 32 5.5S51 12.5 51.5 28C45 25.2 38.5 24.5 32 24.5S19 25.2 12.5 28z", tones.metal) +
  fill("M38 6.2c8 2.3 13.1 9.3 13.5 21.8-3-1.3-6-2.1-9-2.7 1-8-.5-14.6-4.5-19.1z", tones.edge) +
  fill("M18.5 18c1.5-5 5-8 9.5-9-2.5 2.5-5 6-6 10.5z", tones.shine);
const crushedCap = ({ metal, edge, fold }: Tones): string =>
  fill("M12 15.5C15 8 24 5.5 32 5.5S49 8 52 15.5L45 23H19z", metal) +
  fill("M38 6c7 1 12 4 14 9.5L45 23h-6c1.5-6 1-12-1-17z", edge) +
  fill("M19 20.5c8-2 18-2 26 0V26H19z", fold) +
  fill("M18.5 25c8-2.5 19-2.5 27 0 .5 4.5-5 5.2-13.5 5.2S18 29.5 18.5 25z", DARK) +
  dot(32, 17, 3.4, PALE);
const KNITTED_CAP =
  fill("M19 23C18 11 24 6.5 32 6.5S46 11 45 23z", "#4d4531") +
  fill("M37 7.2c6 2 8.6 7 8 15.8h-6c.5-6 .2-11-2-15.8z", "#393222") +
  fill("M17.5 20.5h29v7h-29z", "#625840") +
  line("M22 21.5v5M27 21.5v5M32 21.5v5M37 21.5v5M42 21.5v5", "#40381f", 1.3) +
  fill("M20 47c7 5 17 5 24 0l2 7c-8 5-20 5-28 0z", "#4d4531");

/* Flared helmets, a high peaked cap, a field cap with its flaps up. */
const flaredHelmet = (tones: Tones): string =>
  strap(tones) +
  fill(
    "M9.5 34.5C11.5 30.5 12.3 26 12.7 21 13.5 10.5 21.5 5 32 5s18.5 5.5 19.3 16c.4 5 1.2 9.5 3.2 13.5-3.8-.6-6.6-3-8.5-7.2-4.5-1.9-9-2.6-14-2.6s-9.5.7-14 2.6c-1.9 4.2-4.7 6.6-8.5 7.2z",
    tones.metal,
  ) +
  fill(
    "M38.5 5.9c7.7 1.9 12.2 7 12.8 15.1.4 5 1.2 9.5 3.2 13.5-3.8-.6-6.6-3-8.5-7.2-1.3-.6-2.6-1-3.9-1.4 1-8-.1-14.7-3.6-20z",
    tones.edge,
  ) +
  fill("M18 17c1.5-4.5 5-7.5 9.5-8.3-2.5 2.5-5 5.5-6 9.8z", tones.shine) +
  line("M18 27.3c4.5-1.9 9-2.6 14-2.6s9.5.7 14 2.6", DARK, 1.6);
const peakedCap = ({ metal, edge, shine }: Tones): string =>
  fill("M9.5 14.5C14 8.5 22 3.5 32 3.5s18 5 22.5 11L45.5 22h-27z", metal) +
  fill("M38 4c7.5 1.5 13 5.5 16.5 10.5l-9 7.5H39c1.5-6 1-12.5-1-18z", edge) +
  fill("M18.5 19.5c8-2 19-2 27 0V26h-27z", "#2e322b") +
  fill("M18 25c8-2.5 20-2.5 28 0 .8 5.2-5.5 6-14 6s-14.8-.8-14-6z", DARK) +
  line("M19.5 24.3c7-1.9 18-1.9 25 0", PALE, 1.4) +
  dot(32, 13, 2.2, shine);
const fieldCap = ({ metal, edge, fold, shine }: Tones): string =>
  fill("M18.5 22C18.5 11.5 23.5 7 32 7s13.5 4.5 13.5 15z", metal) +
  fill("M37 7.6c5.8 1.7 8.5 6.4 8.5 14.4H39c.5-5.5 0-10.3-2-14.4z", edge) +
  fill("M17.5 17.5 32 21l14.5-3.5V26h-29z", fold) +
  line("M17.5 17.5 32 21l14.5-3.5", edge, 1.2) +
  fill("M19.5 25.3c7.5-2.3 17.5-2.3 25 0 .8 4-4.7 4.8-12.5 4.8s-13.3-.8-12.5-4.8z", "#2e322b") +
  dot(32, 16.5, 1.1, shine) +
  dot(32, 12.8, 1.1, shine) +
  fill("M20 47.5c3.5-1 6 .5 12 5.5 6-5 8.5-6.5 12-5.5l3 6.5c-9 5-21 5-30 0z", "#383c34");

const WORN: Readonly<Record<EtSide, Readonly<Record<EtClass, (tones: Tones) => string>>>> = {
  allies: {
    soldier: (tones) => STUBBLE + roundHelmet(tones) + NET,
    medic: (tones) => roundHelmet(tones) + CROSS,
    engineer: (tones) => roundHelmet(tones) + GOGGLES,
    fieldops: (tones) => MOUSTACHE + crushedCap(tones),
    covertops: () => PAINT + KNITTED_CAP,
  },
  axis: {
    soldier: (tones) => STUBBLE + flaredHelmet(tones) + NET,
    medic: (tones) => flaredHelmet(tones) + CROSS_DISC,
    engineer: (tones) => flaredHelmet(tones) + GOGGLES,
    fieldops: (tones) => MOUSTACHE + peakedCap(tones),
    covertops: (tones) => PAINT + fieldCap(tones),
  },
};

/** The part of the drawing that is shown. */
export const FACE_BOX = "7 3 50 50";

const face = (side: EtSide, cls: EtClass): string =>
  GROUND + body(TONES[side]) + head(cls === "soldier" ? 2.1 : 1.7) + WORN[side][cls](TONES[side]);
const side = (of: EtSide): Record<EtClass, string> => ({
  soldier: face(of, "soldier"),
  medic: face(of, "medic"),
  engineer: face(of, "engineer"),
  fieldops: face(of, "fieldops"),
  covertops: face(of, "covertops"),
});

/** What goes inside each face's `<svg viewBox={FACE_BOX}>`. */
export const FACES: Readonly<Record<EtSide, Readonly<Record<EtClass, string>>>> = {
  allies: side("allies"),
  axis: side("axis"),
};

export const faceSvg = (cls: EtClass, of: EtSide = "allies"): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${FACE_BOX}" aria-hidden="true">${FACES[of][cls]}</svg>`;
