// Wolfenstein: Enemy Territory's own files as Splash Damage gives them away: the packs a server and its players' games
// read, and the agreement that has to accompany every copy of them. Nostalgia hosts none of them. The sizes and SHA-256
// were measured on the files in Splash Damage's own archive, on 31 December 2026. Nothing but values, so pages, the
// server and the play page all read it.

export type KnownFile = { name: string; size: number; sha256: string };

/** The pack with the maps, pictures, models and sounds: nearly all of the game. */
export const ET_MAIN_PACK: KnownFile = {
  name: "pak0.pk3",
  size: 228_138_631,
  sha256: "712966b20e06523fe81419516500e499c86b2b4fec823856ddbd333fcb3d26e5",
};

/**
 * Every pack of the game, in the order they go into a game folder: the main one last, as nothing takes the folder for
 * the game's without it. mp_bin.pk3 holds the old game's own libraries, which nothing of ours runs, but every server we
 * tried had it.
 */
export const ET_PACKS: readonly KnownFile[] = [
  { name: "pak1.pk3", size: 51_616, sha256: "5610fd749024405b4425a7ce6397e58187b941d22092ef11d4844b427df53e5d" },
  { name: "pak2.pk3", size: 89_910, sha256: "a48ab749a1a12ab4d9137286b1f23d642c29da59845b2bafc8f64e052cf06f3e" },
  { name: "mp_bin.pk3", size: 1_638_102, sha256: "cf0a7ce662421c766f93cc196841849eb66905b047d209dd5f3ed0b1396cd42e" },
  ET_MAIN_PACK,
];

/** The agreement the game comes with. A copy of the packs goes nowhere without it. */
export const ET_LICENCE_FILE: KnownFile = {
  name: "EULA_Wolfenstein_Enemy_Territory.txt",
  size: 14_550,
  sha256: "288f56317884fcfd202cbc73c58499818faf10e7984a93d9619a7d51691a7278",
};
