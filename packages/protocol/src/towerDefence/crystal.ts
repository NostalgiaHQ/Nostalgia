// The crystal the players defend shows how it fares: it cracks, dims, loses its top, and lies in pieces with the last life.
// Every map has a piece for each look at the same place, and the server's plugin shows one of them.

/** From how many lives down it looks one step worse. */
export const CRYSTAL_STAGES = [16, 11, 5, 0] as const;
/** Every look, the whole crystal first. */
export const CRYSTAL_LOOKS = [0, 1, 2, 3, 4] as const;
export type CrystalLook = (typeof CRYSTAL_LOOKS)[number];

export const crystalLook = (lives: number): CrystalLook =>
  CRYSTAL_STAGES.filter((from) => lives <= from).length as CrystalLook;

/** What the map calls the pieces of a look: the whole one's name is also every older map's. */
export const crystalName = (look: CrystalLook): string => (look ? `td_crystal${look}` : "td_crystal");

/**
 * The green light around it. Lights of a style of their own can be changed while the game runs: a letter for each look, "a"
 * is dark and "m" as bright as the map says. 40 is a number neither the game nor the compiler gives to anything.
 */
export const CRYSTAL_LIGHT = { style: 40, levels: ["m", "j", "g", "d", "b"] } as const;
