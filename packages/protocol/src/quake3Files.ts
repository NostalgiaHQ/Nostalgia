// Quake III Arena's own packs as id Software released them, for telling a file someone brings from another: the full
// game's nine (the first is sold, the others are its free 1.32 patch) and the free demo's one. Nostalgia hosts none of the
// full game's. Sizes and SHA-256 are those of Debian's game-data-packager. Nothing but values and words, so pages, the
// server and the play page all read it.

export type KnownPack = { name: string; size: number; sha256: string };

/** The pack with the full game's maps, which only a copy that was bought has. */
export const MAIN_PACK: KnownPack = {
  name: "pak0.pk3",
  size: 479_493_658,
  sha256: "7ce8b3910620cd50a09e4f1100f426e8c6180f68895d589f80e6bd95af54bcae",
};

/** The packs of the free 1.32 patch. The full game's server doesn't start without every one of them. */
export const PATCH_PACKS: readonly KnownPack[] = [
  { name: "pak1.pk3", size: 374_405, sha256: "d4ffd60b4b414c3419499e321b6f5c2e933cf082df85823ad2d6ae2f803e1682" },
  { name: "pak2.pk3", size: 7_511_182, sha256: "ccae938a2f13a03b24902d675181d516a431699701ed88023a307f34b5bcd58c" },
  { name: "pak3.pk3", size: 276_305, sha256: "d03c0a0e06b99f9ecca2be7389f57faed406e85f7c09b9c56afdfa53ba25e312" },
  { name: "pak4.pk3", size: 9_600_350, sha256: "af5f6d5c82fe4440ae0bb660f0648d1fa1731a9e8305a9eb652aa243428697f1" },
  { name: "pak5.pk3", size: 191_872, sha256: "69f87070ca7719e252a3ba97e6483f6663939c987ede550d1268d4d9a07b45bc" },
  { name: "pak6.pk3", size: 7_346_884, sha256: "bb4f0ae2bf603b050fb665436d3178ce7c1c20360e67bacf7c14d93daff38daf" },
  { name: "pak7.pk3", size: 320_873, sha256: "de6283ce23e3486a2622c5dbf73d3721a59f24debd380e90f43a97d952fea283" },
  { name: "pak8.pk3", size: 454_478, sha256: "812c9e97f231e89cefede3848c6110b7bd34245093af6f22c2cacde3e6b15663" },
];

/** The demo's only pack, which has the same name. */
export const DEMO_PACK: KnownPack = {
  name: "pak0.pk3",
  size: 46_853_694,
  sha256: "e77abad2466f45a0a7ea018445528f9b95a0fe7789fa1abc1a7718bbf0754b08",
};

const megabytes = (bytes: number): string => {
  const size = bytes / 1_000_000;
  return `${size >= 10 ? size.toFixed(0) : size.toFixed(1)} MB`;
};

/**
 * Why a file of `size` bytes can't be the full game's main pack, naming the usual mistakes, or null when its size is
 * right and its contents are worth reading. `wanted` is the size of the one it has to be.
 */
export function mainPackProblem(size: number, wanted: number = MAIN_PACK.size): string | null {
  if (size === wanted) return null;
  const right = `The full game's is about ${megabytes(wanted)}.`;
  if (size === DEMO_PACK.size) return `It is the demo's ${DEMO_PACK.name} (${megabytes(size)}). ${right}`;
  return size < wanted
    ? `It is ${megabytes(size)}. ${right} The copy may have been cut short, or this is another file.`
    : `It is ${megabytes(size)}, so it is another file. ${right}`;
}

/** Why a file of the right size isn't the pack after all. */
export const MAIN_PACK_CHANGED =
  "It has the right size, but not the right contents. It may be damaged: copy it from the game again.";
