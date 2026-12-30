// A mark of our own for each site: never the games' logos. `--a` and `--on-a` are the look's accent and what's on it.
import type { GameSiteId } from "@nostalgia/protocol/gameSites";

export const MARKS: Record<GameSiteId, { box: string; paths: string }> = {
  cstrike: {
    box: "0 0 32 32",
    paths: `<rect x="1" y="1" width="30" height="30" rx="3" fill="var(--a, #e8b64c)"/><g fill="none" stroke="var(--on-a, #1d1a10)" stroke-width="2.6"><circle cx="16" cy="16" r="7.5"/><path d="M16 4.500v7M16 20.500v7M4.500 16h7M20.500 16h7"/></g>`,
  },
  quake: {
    box: "0 0 32 32",
    paths: `<path d="M28 4c-7-1-12 1-16 6l-2 3-5 1-3 5 6 0 5 5 0 6 5-3 1-5 3-2c5-4 7-9 6-16z" fill="var(--a, #ff5a2c)"/><circle cx="20.500" cy="11.500" r="2.800" fill="var(--on-a, #1c0502)"/><path d="M8 22c-3 0-5 3-5 7 4 0 7-2 7-5z" fill="#ffc24a"/>`,
  },
  halflife: {
    box: "0 0 32 32",
    paths: `<path d="M5 1h22l4 4v22l-4 4H5l-4-4V5z" fill="var(--a, #ff9d1c)"/><path d="M8 26 20.500 9.500c1.600-2.200 4.600-1.200 4.200 1.400l-.4 2.600M8 26l-1.400-2.600M8 26l2.900.3" fill="none" stroke="var(--on-a, #1d1000)" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
};

export const markSvg = (id: GameSiteId): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MARKS[id].box}">${MARKS[id].paths}</svg>`;
