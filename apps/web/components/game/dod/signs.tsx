// The signs of Day of Defeat's screens (design/day-of-defeat.html, C): each side's, and what a point of the map is. One
// colour each, the text's.
import type { Sign } from "@/lib/game/dod/flags";
import { isSide, TEAM } from "@/lib/game/dod/classes";

const PATHS = {
  star: "m12 1.5 3 7.3 7.9.6-6 5.1 1.9 7.7L12 18l-6.8 4.2 1.9-7.7-6-5.1 7.9-.6z",
  bar: "M9 2h6v7h7v6h-7v7H9v-7H2V9h7z",
  flag: "M4 1h2.500v22H4zm4 1.500c4-2 7 2 13 0v10c-6 2-9-2-13 0z",
  gun: "M2 11 18 4l1.500 3.500L13 10.500l3 5.500h4v3h-4a4 4 0 0 1-8 0H3v-3h4l-1.500-3.500L3.500 14z",
  bridge: "M1 8h22v3h-2v9h-3v-3a6 6 0 0 0-12 0v3H3v-9H1zM4 4h2v3H4zm7 0h2v3h-2zm7 0h2v3h-2z",
  radio: "M17 1h2v7h3v14H2V8h15zM5 11v8h6v-8zm9 0v2h5v-2zm0 4v4h5v-4z",
  papers: "M5 1h10l5 5v17H5zm3 8v2h9V9zm0 4v2h9v-2zm0 4v2h6v-2z",
  truck: "M1 6h13v3h4l5 5v4h-2a3 3 0 0 1-6 0H9a3 3 0 0 1-6 0H1zm15 5v3h4l-3-3z",
  target:
    "M11 1h2v3a8 8 0 0 1 7 7h3v2h-3a8 8 0 0 1-7 7v3h-2v-3a8 8 0 0 1-7-7H1v-2h3a8 8 0 0 1 7-7zm1 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  carried: "M12 1 21 6v12l-9 5-9-5V6zm0 3L7 6.800l5 2.700 5-2.700zM5.500 9v7.500l5 2.800v-7.500z",
} as const;
export type SignName = keyof typeof PATHS;

export function SignIcon({ sign, className }: { sign: SignName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" fillRule="evenodd" d={PATHS[sign]} />
    </svg>
  );
}

export const sideSign = (team: number): SignName =>
  team === TEAM.allies ? "star" : team === TEAM.axis ? "bar" : "flag";

/** A flag shows whose it is; anything else what it is, its colour telling the rest. */
export const pointSign = (sign: Sign, owner: number): SignName =>
  sign === "flag" ? (isSide(owner) ? sideSign(owner) : "flag") : sign;
