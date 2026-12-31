// The HUD's own drawings, in the colours Quake III Arena gives its weapons (_parts.scss, by `data-kind`): weapons,
// what else kills, items and medals.
import type { Cause, ItemKind, Medal } from "@/lib/quake3/hud/names";
import css from "./Arena.module.scss";

export type IconName = Cause | ItemKind | "flag" | "assist";

const SHAPES: Readonly<Record<IconName, string>> = {
  gauntlet:
    "M31 16L25.8 19.6L28.6 24.1L22.3 24.4L22.2 29.6L16.8 26.5L13.9 30.8L11 25.2L6.2 27.3L6.8 21.1L1.6 20.2L5.5 15.3L1.6 11.8L7.6 9.7L6.2 4.7L12.3 6.2L13.9 1.2L18.2 5.7L22.2 2.4L23.4 8.6L28.6 7.9L26.3 13.7zM16 11.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z",
  machinegun: "M3 5h17l8 3-8 3H3zm0 8h17l8 3-8 3H3zm0 8h17l8 3-8 3H3z",
  shotgun: "M3 3h7v19H3zm0 21h7v4H3zM12.5 3h7v19h-7zm0 21h7v4h-7zM22 3h7v19h-7zm0 21h7v4h-7z",
  grenade: "M11 3h8v3h4l5 6-2 1-4-4h-3v2a9.5 9.5 0 1 1-8 0z",
  rocket: "M12 11h10q6 1 9 5-3 4-9 5H12zM10 11v10l-5 6H1l3-8v-6L1 5h4zM22 14v4h2v-4z",
  lightning: "M20 1 5 18h9l-5 13 18-19h-9l6-11z",
  railgun:
    "M1 17.4L1.9 19.7L2.9 21.1L3.8 21.6L4.8 21L5.7 19.4L6.6 17.1L7.6 14.4L8.5 11.8L9.4 9.5L10.4 8.1L11.3 7.6L12.2 8.2L13.2 9.8L14.1 12.1L15.1 14.8L16 17.4L16.9 19.7L17.9 21.1L18.8 21.6L19.8 21L20.7 19.4L21.6 17.1L22.6 14.4L23.5 11.8L24.4 9.5L25.4 8.1L26.3 7.6L27.2 8.2L28.2 9.8L29.1 12.1L30.1 14.8L31 17.4L31 20.2L30.1 17.6L29.1 14.9L28.2 12.6L27.2 11L26.3 10.4L25.4 10.9L24.4 12.3L23.5 14.6L22.6 17.2L21.6 19.9L20.7 22.2L19.8 23.8L18.8 24.4L17.9 23.9L16.9 22.5L16 20.2L15.1 17.6L14.1 14.9L13.2 12.6L12.2 11L11.3 10.4L10.4 10.9L9.4 12.3L8.5 14.6L7.6 17.2L6.6 19.9L5.7 22.2L4.8 23.8L3.8 24.4L2.9 23.9L1.9 22.5L1 20.2zM1 11.8L1.9 9.5L2.9 8.1L3.8 7.6L4.8 8.2L5.7 9.8L6.6 12.1L7.6 14.8L8.5 17.4L9.4 19.7L10.4 21.1L11.3 21.6L12.2 21L13.2 19.4L14.1 17.1L15.1 14.4L16 11.8L16.9 9.5L17.9 8.1L18.8 7.6L19.8 8.2L20.7 9.8L21.6 12.1L22.6 14.8L23.5 17.4L24.4 19.7L25.4 21.1L26.3 21.6L27.2 21L28.2 19.4L29.1 17.1L30.1 14.4L31 11.8L31 14.6L30.1 17.2L29.1 19.9L28.2 22.2L27.2 23.8L26.3 24.4L25.4 23.9L24.4 22.5L23.5 20.2L22.6 17.6L21.6 14.9L20.7 12.6L19.8 11L18.8 10.4L17.9 10.9L16.9 12.3L16 14.6L15.1 17.2L14.1 19.9L13.2 22.2L12.2 23.8L11.3 24.4L10.4 23.9L9.4 22.5L8.5 20.2L7.6 17.6L6.6 14.9L5.7 12.6L4.8 11L3.8 10.4L2.9 10.9L1.9 12.3L1 14.6zM1 15h30v2H1z",
  plasma: "m16 0 2.6 9.2L26 3.5 22.3 12 32 14.5l-9.4 3L28 26l-8.5-4L16 32l-3-9.8L4.5 27l5-8.5L0 15l9.8-2.6L6 4l7.6 5z",
  bfg: "M16 1a15 15 0 0 1 13 7.5L20 13.7a4.6 4.6 0 0 0-8 0L3 8.5A15 15 0 0 1 16 1zM1.5 11.5 10.8 17a4.6 4.6 0 0 0 3.7 5.5V31A15 15 0 0 1 1.5 11.5zm29 0A15 15 0 0 1 17.5 31v-8.5a4.6 4.6 0 0 0 3.7-5.5zM16 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z",
  // The four OpenArena adds: its hook, three nails, a mine with its spikes, and a ring of barrels.
  hook: "M14 1h4v11h-4zM8 12h16v4h-6v8q0 3 4 3 3 0 3-4h4q0 8-7 8-8 0-8-7v-8H8z",
  nailgun: "M2 5h20l8 2-8 2H2zM2 14h20l8 2-8 2H2zM2 23h20l8 2-8 2H2zM2 3h3v8H2zm0 9h3v8H2zm0 9h3v8H2z",
  mines:
    "M14.5 1h3v5.1a10 10 0 0 1 4.6 1.9l3.6-3.6 2.1 2.1-3.6 3.6a10 10 0 0 1 1.9 4.6H31v3h-4.9a10 10 0 0 1-1.9 4.6l3.6 3.6-2.1 2.1-3.6-3.6a10 10 0 0 1-4.6 1.9V31h-3v-4.7a10 10 0 0 1-4.6-1.9l-3.6 3.6-2.1-2.1 3.6-3.6a10 10 0 0 1-1.9-4.6H1v-3h4.9a10 10 0 0 1 1.9-4.6L4.2 6.5l2.1-2.1 3.6 3.6a10 10 0 0 1 4.6-1.9zM16 12a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  chaingun:
    "M16 1a15 15 0 1 1 0 30 15 15 0 0 1 0-30zm0 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm9.5 5.500a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm-19 0a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM22 20a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm-12 0a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
  health: "M11 2h10v9h9v10h-9v9H11v-9H2V11h9z",
  armour: "M16 1q6 4 13 4 0 18-13 26Q3 23 3 5q7 0 13-4zm0 5.5V25q8-6 8.5-16-4.5-.5-8.5-2.5z",
  skull:
    "M16 2C8 2 3 7 3 14c0 5 2 7 5 9v6h4v-3h2v3h4v-3h2v3h4v-6c3-2 5-4 5-9C29 7 24 2 16 2zm-5.5 10a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zm11 0a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM16 18l2 4h-4z",
  telefrag:
    "M16 1a15 15 0 1 1 0 30 15 15 0 0 1 0-30zm0 4a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12z",
  lava: "M16 1q2 7 7 11t5 9q-1 9-12 10Q5 30 4 21q0-6 5-10 1 4 3 5 1-9 4-15zm0 17q-5 4-5 8 1 3 5 3t5-3q0-4-5-8z",
  slime: "M16 1q2 7 7 11t5 9q-1 9-12 10Q5 30 4 21q0-6 5-10 1 4 3 5 1-9 4-15zm0 17q-5 4-5 8 1 3 5 3t5-3q0-4-5-8z",
  water: "M16 1q9 12 9 19a9 9 0 0 1-18 0q0-7 9-19zm-5 18a5 5 0 0 0 5 6v-3a2 2 0 0 1-2-3z",
  fall: "M12 1h8v14h7L16 28 5 15h7zM4 29h24v3H4z",
  quad: "M16 1 31 16 16 31 1 16zm0 6-9 9 9 9 9-9zm0 4 5 5-5 5-5-5z",
  suit: "M16 1l12 5v9q0 11-12 16Q4 26 4 15V6zm-6 9v5h12v-5z",
  haste: "M2 5l12 11L2 27zm14 0 14 11-14 11z",
  invisible:
    "M16 6q10 0 15 10-5 10-15 10T1 16Q6 6 16 6zm0 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  regeneration: "M12 2h8v10h10v8H20v10h-8V20H2v-8h10zm2.5 2.5v10h-10v3h10v10h3v-10h10v-3h-10v-10z",
  flight: "M16 3l5 9 10-3-7 10 2 10-10-6-10 6 2-10L1 9l10 3z",
  teleporter: "M16 1a15 15 0 1 1 0 30 15 15 0 0 1 0-30zm0 4a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 3 6 8h-4v8h-4v-8h-4z",
  flag: "M5 2h3v28H5zM9.5 4q5.5-3 10.5 0t10 0v13q-5 3-10 0t-10.5 0z",
  assist: "M1 16 12 6v6h8V6l11 10-11 10v-6h-8v6z",
  medkit: "M10 6V2h12v4h8v22H2V6zm3 0h6V5h-6zm0 5v4H9v5h4v4h6v-4h4v-5h-4v-4z",
};

/** The railgun's two waves cross, and a crossing isn't a hole. */
const fillRule = (name: IconName) => (name === "railgun" ? "nonzero" : "evenodd");

export function Icon({ name, label }: { name: IconName; label?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      data-kind={name}
      className={css.icon}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <path fillRule={fillRule(name)} d={SHAPES[name]} />
    </svg>
  );
}

/** The path of a drawing, for one inside another picture. */
export const iconShape = (name: IconName) => ({ d: SHAPES[name], fillRule: fillRule(name) }) as const;

export const MEDAL_NAMES: Readonly<Record<Medal, string>> = {
  excellent: "Excellent",
  impressive: "Impressive",
  humiliation: "Humiliation",
  capture: "Capture",
  assist: "Assist",
  defence: "Defence",
};
const MEDAL_SHAPES: Readonly<Record<Medal, IconName>> = {
  excellent: "skull",
  impressive: "railgun",
  humiliation: "gauntlet",
  capture: "flag",
  assist: "assist",
  defence: "armour",
};
const LEAVES = [40, 65, 90, 115, 140].flatMap((angle) => [180 + angle, 180 - angle]);

export function MedalIcon({ medal }: { medal: Medal }) {
  const shape = MEDAL_SHAPES[medal];
  return (
    <svg viewBox="0 0 64 64" data-medal={medal} className={css.medal} role="img" aria-label={MEDAL_NAMES[medal]}>
      {LEAVES.map((angle) => (
        <path key={angle} transform={`rotate(${angle} 32 32)`} d="M32 1q5 6 0 13-5-7 0-13z" />
      ))}
      <circle cx="32" cy="32" r="18" />
      <path transform="translate(20 20) scale(.75)" fillRule={fillRule(shape)} d={SHAPES[shape]} />
    </svg>
  );
}
