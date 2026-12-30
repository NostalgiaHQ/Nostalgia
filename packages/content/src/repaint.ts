// Pictures a map's maker painted on its walls that Nostalgia's players don't get to see: advertisements of long gone
// websites. The map file stays as it is, since the server turns away a player whose map differs from its own. The engine
// takes another picture for a texture from materials/common instead (host_allow_materials), so the wall is made whole
// there, from the plain wall in the player's own copy of the map's WAD. No picture of the game is kept here.
import { readWad } from "./wad";

export type Repaint = {
  /** The texture the map shows, as its faces name it, and its size in texels. */
  texture: string;
  width: number;
  height: number;
  /** The plain wall it was painted on, and the WAD that holds it. The picture starts at the wall's first texel. */
  wall: string;
  wad: string;
};

/** GameHelper.com's banner on two walls of de_dust2, in two halves: over the way into the tunnels, and beside site A. */
export const REPAINTS: readonly Repaint[] = ["cssandwallgh1a", "cssandwallgh1b"].map((texture) => ({
  texture,
  width: 256,
  height: 96,
  wall: "-0cssandwall",
  wad: "cs_dust.wad",
}));

/** Tells the engine to look for the pictures. Set before it loads a map. */
export const REPAINT_COMMAND = "host_allow_materials 1";

const MIPTEX = 0x43;

/** A wall's picture, `width` by `height` texels of its texture side by side, as an uncompressed 24-bit TGA. */
function wallTga(wad: Uint8Array, { wall, width, height }: Repaint): Uint8Array | undefined {
  const lump = readWad(wad).find((entry) => entry.name === wall && entry.type === MIPTEX && entry.compression === 0);
  if (!lump) return undefined;
  const mip = wad.subarray(lump.offset, lump.offset + lump.diskSize);
  if (mip.length < 40) return undefined;
  const view = new DataView(mip.buffer, mip.byteOffset, mip.byteLength);
  const [across, down, pixels, smallest] = [16, 20, 24, 36].map((at) => view.getUint32(at, true)) as [
    number,
    number,
    number,
    number,
  ];
  // The palette follows the smallest picture and its two bytes of colour count.
  const palette = smallest + (across >> 3) * (down >> 3) + 2;
  if (!across || !down || pixels + across * down > mip.length || palette + 768 > mip.length) return undefined;
  const HEADER = 18;
  const out = new Uint8Array(HEADER + width * height * 3);
  const header = new DataView(out.buffer);
  out[2] = 2; // uncompressed, by colour
  header.setUint16(12, width, true);
  header.setUint16(14, height, true);
  out[16] = 24; // bits a pixel
  out[17] = 0x20; // the top row first
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = palette + mip[pixels + (y % down) * across + (x % across)]! * 3;
      const at = HEADER + (y * width + x) * 3;
      out[at] = mip[color + 2]!;
      out[at + 1] = mip[color + 1]!;
      out[at + 2] = mip[color]!;
    }
  }
  return out;
}

/**
 * The files that go with a downloaded game file, by their path in the engine's folder: for a WAD with a wall to put
 * back, the wall's pictures. None for any other file, or for a WAD without that wall or that can't be read: the engine
 * then shows the map as it was made.
 */
export function repaints(path: string, data: Uint8Array): { path: string; data: Uint8Array }[] {
  const [, mod, file] = /^([^/]+)\/([^/]+)$/.exec(path.toLowerCase()) ?? [];
  const wanted = REPAINTS.filter(({ wad }) => wad === file);
  try {
    return wanted.flatMap((repaint) => {
      const picture = wallTga(data, repaint);
      return picture ? [{ path: `${mod}/materials/common/${repaint.texture}.tga`, data: picture }] : [];
    });
  } catch {
    return [];
  }
}
