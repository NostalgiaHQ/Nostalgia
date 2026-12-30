import sharp from "sharp";
import siteMark from "../../public/favicon.svg?raw";

/** What an icon stands on, where the system cuts it to its own shape and would show black through it. */
export type Ground = {
  colour: string;
  /** The mark's share of the icon's width. */
  mark: number;
};
/** iOS rounds the corners; Android may cut a maskable icon to a circle, 80% of it wide. */
export const TOUCH_MARK = 0.76;
export const MASKABLE_MARK = 0.6;

/** A mark (the site's own without one) as a PNG, rendered from the vector source at each size. */
export async function iconPng(size: number, { mark = siteMark, ground }: { mark?: string; ground?: Ground } = {}) {
  const inner = ground ? Math.round(size * ground.mark) : size;
  const png = await sharp(Buffer.from(mark), { density: 288 }).resize(inner, inner).png().toBuffer();
  if (!ground) return png;
  const { colour: background } = ground;
  return sharp({ create: { width: size, height: size, channels: 3, background } })
    .composite([{ input: png }])
    .png()
    .toBuffer();
}

export async function faviconIco(mark?: string) {
  const size = 48;
  const png = await iconPng(size, { mark });
  // ICO header (6 bytes) followed by one directory entry (16 bytes) pointing to the PNG.
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2); // icon
  header.writeUInt16LE(1, 4); // image count
  header[6] = size;
  header[7] = size;
  header.writeUInt16LE(1, 10); // planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(header.length, 18);
  return Buffer.concat([header, png]);
}
