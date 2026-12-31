// OpenArena's maps: the names their authors gave them, and the pack each is in. Pure.
import type { MapPacks } from "../shared/mapPacks";

const TITLES: Readonly<Record<string, string>> = {
  aggressor: "Aggressive Tendencies",
  am_lavaarena: "Lava Arena",
  am_lavactf: "Lava Arena (CTF)",
  am_lavactfxl: "Lava Arena (CTF XL)",
  am_mckinleyish2: "McKinleyish Retribution",
  am_spacecont: "Space Contact",
  am_thornish: "Thornish Revenge",
  am_underworks2: "Under Working 2.0",
  blitzkrieg3: "Blitzkrieg Base",
  cbctf1: "Capture The Space",
  ctf_compromise: "Foul Compromise",
  ctf_gate1: "Outer Gates",
  ctf_inyard: "Inner Yard",
  czest1dm: "Monastery At Night",
  czest1tourney: "The Space Spire",
  czest2ctf: "The Bridge of Despair",
  czest3ctf: "Holy Wars",
  delta: "Mission Over Mars",
  hydronex2: "Hydrocapture 2.0",
  kaos2: "Khaos Everywhere!",
  mlca1: "Meisterlampe’s Temple",
  mlctf1beta: "Encephalomalacia",
  oa_bases3: "Some Bases",
  oa_bases3p3ta: "Some Bases (Improved TA)",
  oa_bases7: "Some Awful Bases",
  oa_ctf2: "CTF 2",
  oa_dm1: "Think Twice Or Die",
  oa_dm2: "Trappie Land",
  oa_dm3: "Abandoned Base",
  oa_dm4: "A Bad Place",
  oa_dm5: "Inner Cistern",
  oa_dm7: "Outer Cistern",
  oa_koth1: "Repulsive Castle",
  oa_koth2: "Floating Tower",
  oa_minia: "Kit’s Mini Arena",
  oa_pvomit: "Projectile Vomit",
  oa_reptctf11: "Colliding in the Factory",
  oa_rpg3dm2: "Trial By Error",
  oa_shine: "Shine In The Atmosphere",
  oa_shouse: "Strange House",
  oa_spirit3: "Where Fears Collide",
  oa_thor: "Thor’s Valhalla",
  oasago1: "Sago’s Inner Castle",
  oasago2: "Sago’s Outer Castle",
  ps37ctf2: "Obey 37 2.0",
  ps9ctf: "Obey 9",
  pul1ctf: "Der Koberwascher",
  "pul1duel-oa": "Five Steps Ahead",
  pxlfan: "The Fan Of Death!",
  sleekgrinder: "Sleek Grinder",
  slimefac: "Slime Facility",
  suspended: "Suspended Satellite",
};

/** A map's own name, or the name of its file for one Nostalgia doesn't know. */
export const mapTitle = (map: string): string =>
  Object.hasOwn(TITLES, map.toLowerCase()) ? TITLES[map.toLowerCase()]! : map;

/** The names of the packs are apps/server/src/games/openarena/packs-pin.ts's. */
export const MAP_PACKS: MapPacks = {
  mapOf: ({ name }) => /^oa-3-map-(.+)\.pk3$/i.exec(name)?.[1]?.toLowerCase() ?? null,
};
