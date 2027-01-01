// The images an id Tech 3 game paints its maps with, as RGBA: Targa files, which it has a reader for here, and JPEG and PNG
// ones, which sharp reads.
import sharp from "sharp";
import type { GameFiles } from "./pk3";

export type Image = { width: number; height: number; /** Four bytes a pixel. */ pixels: Uint8Array };

/** A Targa picture with 8 (grey), 24 or 32 bits a pixel, plain or packed. */
export function readTarga(buf: Uint8Array): Image {
  const kind = buf[2]!;
  const [width, height] = [buf[12]! | (buf[13]! << 8), buf[14]! | (buf[15]! << 8)];
  const size = buf[16]! >> 3;
  if (![2, 3, 10, 11].includes(kind) || ![1, 3, 4].includes(size)) throw new Error("a Targa picture of another kind");
  const pixels = new Uint8Array(width * height * 4);
  const down = (buf[17]! & 0x20) !== 0;
  let at = 18 + buf[0]!;
  const put = (index: number, from: number) => {
    const row = Math.floor(index / width);
    const to = ((down ? row : height - 1 - row) * width + (index % width)) * 4;
    const grey = size === 1;
    pixels[to] = buf[from + (grey ? 0 : 2)]!;
    pixels[to + 1] = buf[from + (grey ? 0 : 1)]!;
    pixels[to + 2] = buf[from]!;
    pixels[to + 3] = size === 4 ? buf[from + 3]! : 255;
  };
  for (let i = 0; i < width * height && at < buf.length;) {
    // A packed picture comes in runs of one pixel said once, or of pixels one by one.
    const head = kind < 10 ? 0 : buf[at++]!;
    const run = kind < 10 ? 1 : (head & 127) + 1;
    for (let k = 0; k < run && i < width * height; k++) {
      put(i++, at);
      if (!(head & 128)) at += size;
    }
    if (head & 128) at += size;
  }
  return { width, height, pixels };
}

/** An image by the name a shader gives it: the game looks for it under each ending, whichever the name has. */
export async function loadImage(files: GameFiles, name: string): Promise<Image | undefined> {
  const bare = name.replace(/\.(tga|jpe?g|png)$/i, "");
  for (const ending of [".tga", ".jpg", ".png"]) {
    const bytes = files.read(bare + ending);
    if (!bytes) continue;
    if (ending === ".tga") return readTarga(bytes);
    const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { width: info.width, height: info.height, pixels: new Uint8Array(data) };
  }
  return undefined;
}
