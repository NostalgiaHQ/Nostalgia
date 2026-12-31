// A picture as a TGA file, which every build of Quake III Arena reads. Pure: pixels in, bytes out.

const HEADER = 18
const TRUE_COLOUR = 2

/** `pixels` are RGBA, from the top left. The file's rows go up from the bottom: the game takes no others. */
export function tga(width: number, height: number, pixels: Uint8Array): Buffer {
  if (pixels.length !== width * height * 4) throw new RangeError('A picture needs four bytes for each pixel.')
  const out = Buffer.alloc(HEADER + pixels.length)
  out[2] = TRUE_COLOUR
  out.writeUInt16LE(width, 12)
  out.writeUInt16LE(height, 14)
  out[16] = 32
  out[17] = 8 // bits of transparency
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const from = ((height - 1 - row) * width + column) * 4
      const to = HEADER + (row * width + column) * 4
      out[to] = pixels[from + 2]!
      out[to + 1] = pixels[from + 1]!
      out[to + 2] = pixels[from]!
      out[to + 3] = pixels[from + 3]!
    }
  }
  return out
}
