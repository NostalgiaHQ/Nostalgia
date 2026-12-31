// A mark of our own for each game, which its own site wears too: never the games' logos. `--a` and `--on-a` are the look's
// accent and what's on it.
import type { ListedGame } from "@nostalgia/protocol";

export const MARKS: Record<ListedGame, { box: string; paths: string }> = {
  cs16: {
    box: "0 0 32 32",
    paths: `<rect x="1" y="1" width="30" height="30" rx="3" fill="var(--a, #e8b64c)"/><g fill="none" stroke="var(--on-a, #1d1a10)" stroke-width="2.6"><circle cx="16" cy="16" r="7.5"/><path d="M16 4.500v7M16 20.500v7M4.500 16h7M20.500 16h7"/></g>`,
  },
  quake3: {
    box: "0 0 32 32",
    paths: `<path d="M28 4c-7-1-12 1-16 6l-2 3-5 1-3 5 6 0 5 5 0 6 5-3 1-5 3-2c5-4 7-9 6-16z" fill="var(--a, #ff5a2c)"/><circle cx="20.500" cy="11.500" r="2.800" fill="var(--on-a, #1c0502)"/><path d="M8 22c-3 0-5 3-5 7 4 0 7-2 7-5z" fill="#ffc24a"/>`,
  },
  hldm: {
    box: "0 0 32 32",
    paths: `<path d="M5 1h22l4 4v22l-4 4H5l-4-4V5z" fill="var(--a, #ff9d1c)"/><path d="M8 26 20.500 9.500c1.600-2.200 4.600-1.200 4.200 1.400l-.4 2.600M8 26l-1.400-2.600M8 26l2.900.3" fill="none" stroke="var(--on-a, #1d1000)" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  // A soldier's helmet, in a colour of its own: the site's accent is a red pencil's.
  dod: {
    box: "0 0 32 32",
    paths: `<path d="M4 19C4 10 9 5 16 5s12 5 12 14l3 2.500v2.500H1v-2.500z" fill="#a9b06a"/><path d="M7 24c1 5 5 6.500 9 6.500s8-1.500 9-6.500" fill="none" stroke="#a9b06a" stroke-width="2.400"/><path d="M8 17c0-5 3-8 6.500-8.700" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>`,
  },
  // A portable radio with its aerial out, in brass (design/enemy-territory-site/radio.html).
  et: {
    box: "0 0 32 32",
    paths: `<path d="M7.5 11 4.2 1.5" stroke="#f3d898" stroke-width="2" stroke-linecap="round"/><path d="M11.8 6.8a6 6 0 0 0-2.2-4.9M16.2 6.6A11 11 0 0 0 13.6.9" fill="none" stroke="#d2a656" stroke-width="1.9" stroke-linecap="round"/><rect x="1.5" y="10" width="29" height="20" rx="3.5" fill="#d2a656"/><rect x="4.5" y="13" width="23" height="7.6" rx="1.2" fill="#1a1207"/><rect x="5.7" y="14.2" width="20.6" height="5.2" rx=".5" fill="#ffe6a8"/><path d="M19 13.2v7.2" stroke="#b9200f" stroke-width="2"/><circle cx="8.5" cy="25.3" r="2.7" fill="#1a1207"/><circle cx="23.5" cy="25.3" r="2.7" fill="#1a1207"/><path d="M13.2 24h5.6M13.2 26.8h5.6" stroke="#1a1207" stroke-width="1.5"/>`,
  },
  // Blue against red, with one crosshair over both (design/openarena-site.html, 3).
  openarena: {
    box: "0 0 32 32",
    paths: `<path d="M6 1H20L12 31H1Z" fill="#1463d6"/><path d="M22 1H31L26 31H14Z" fill="#e0301f"/><circle cx="16" cy="16" r="6.5" fill="none" stroke="#fff" stroke-width="2.8"/><path d="M16 6v5M16 21v5M6 16h5M21 16h5" stroke="#fff" stroke-width="2.8"/>`,
  },
};

export const markSvg = (game: ListedGame): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MARKS[game].box}">${MARKS[game].paths}</svg>`;
