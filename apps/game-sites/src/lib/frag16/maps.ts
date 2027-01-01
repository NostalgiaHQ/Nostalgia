// The maps' pictures on frag16.com: which maps have one, and where the site serves it (pages/maps/[game]/[name].webp.ts).
// Counter-Strike's are the main site's, Enemy Territory's are our engravings, and the others lie in assets/maps, drawn by
// tools/map-pictures (npm run map-cards). A test holds these lists to the files.
import type { ListedGame } from "@nostalgia/protocol";
import { MAP_PICTURES } from "@nostalgia/protocol/maps";
import { ET_MAP_IDS } from "../etMaps";

/** The games whose pictures lie in assets/maps, a folder for each. */
export const DRAWN = {
  quake3: ["q3dm1", "q3dm17", "q3dm7", "q3tourney2"],
  hldm: [
    "boot_camp",
    "bounce",
    "contamination",
    "crossfire",
    "datacore",
    "disposal",
    "doublecross",
    "frenzy",
    "gasworks",
    "lambda_bunker",
    "pool_party",
    "rapidcore",
    "rocket_frenzy",
    "rustmill",
    "snark_pit",
    "stalkyard",
    "subtransit",
    "undertow",
    "xen_dm",
  ],
  dod: [
    "dod_anzio",
    "dod_avalanche",
    "dod_caen",
    "dod_charlie",
    "dod_chemille",
    "dod_donner",
    "dod_escape",
    "dod_falaise",
    "dod_flash",
    "dod_flugplatz",
    "dod_forest",
    "dod_glider",
    "dod_jagd",
    "dod_kalt",
    "dod_kraftstoff",
    "dod_merderet",
    "dod_northbound",
    "dod_saints",
    "dod_sturm",
    "dod_switch",
    "dod_vicenza",
    "dod_zalec",
  ],
  openarena: [
    "aggressor",
    "am_lavaarena",
    "am_lavactf",
    "am_lavactfxl",
    "am_mckinleyish2",
    "am_spacecont",
    "am_thornish",
    "am_underworks2",
    "blitzkrieg3",
    "cbctf1",
    "ctf_compromise",
    "ctf_gate1",
    "ctf_inyard",
    "czest1dm",
    "czest1tourney",
    "czest2ctf",
    "czest3ctf",
    "delta",
    "hydronex2",
    "kaos2",
    "mlca1",
    "mlctf1beta",
    "oa_bases3",
    "oa_bases3p3ta",
    "oa_bases7",
    "oa_ctf2",
    "oa_dm1",
    "oa_dm2",
    "oa_dm3",
    "oa_dm4",
    "oa_dm5",
    "oa_dm7",
    "oa_koth1",
    "oa_koth2",
    "oa_minia",
    "oa_pvomit",
    "oa_reptctf11",
    "oa_rpg3dm2",
    "oa_shine",
    "oa_shouse",
    "oa_spirit3",
    "oa_thor",
    "oasago1",
    "oasago2",
    "ps37ctf2",
    "ps9ctf",
    "pul1ctf",
    "pul1duel-oa",
    "pxlfan",
    "sleekgrinder",
    "slimefac",
    "suspended",
  ],
} as const satisfies Partial<Record<ListedGame, readonly string[]>>;

/** Every map with a picture, by its name in lower case. */
export const PICTURED: Readonly<Record<ListedGame, readonly string[]>> = {
  cs16: Object.keys(MAP_PICTURES),
  et: ET_MAP_IDS,
  ...DRAWN,
};

/** The sizes it is served in: for a card, and for a row at twice its pixels. */
export const MAP_SIZES = { "": { width: 640, height: 400 }, ".small": { width: 192, height: 120 } } as const;

/** Where a map's picture is, or null for a map without one. */
export function mapPicture(game: ListedGame, map: string, size: keyof typeof MAP_SIZES): string | null {
  const name = map.toLowerCase();
  return PICTURED[game].includes(name) ? `/maps/${game}/${name}${size}.webp` : null;
}
