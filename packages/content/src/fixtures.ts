// Tests' game files: minimal BSPs, WADs and packs built in memory.

/** A minimal BSP v30: an entity lump and a texture lump with the given miptex names (pixel data or external). */
export function bsp(entities: string, textures: { name: string; embedded?: boolean }[]): Uint8Array {
  const enc = new TextEncoder();
  const ents = enc.encode(entities);
  const header = 4 + 15 * 8;
  const texCount = textures.length;
  const texDir = 4 + texCount * 4;
  const mipSize = 40;
  const texLump = new Uint8Array(texDir + texCount * mipSize);
  const tv = new DataView(texLump.buffer);
  tv.setInt32(0, texCount, true);
  textures.forEach((t, i) => {
    const at = texDir + i * mipSize;
    tv.setInt32(4 + i * 4, at, true);
    texLump.set(enc.encode(t.name).subarray(0, 15), at);
    tv.setUint32(at + 24, t.embedded ? 40 : 0, true);
  });
  const out = new Uint8Array(header + ents.length + texLump.length);
  const v = new DataView(out.buffer);
  v.setInt32(0, 30, true);
  v.setInt32(4, header, true);
  v.setInt32(8, ents.length, true);
  v.setInt32(4 + 2 * 8, header + ents.length, true);
  v.setInt32(8 + 2 * 8, texLump.length, true);
  out.set(ents, header);
  out.set(texLump, header + ents.length);
  return out;
}

/** A WAD3 with one lump per name; each lump's bytes are its index repeated. */
export function wad(names: string[]): Uint8Array {
  const size = 8;
  const out = new Uint8Array(12 + names.length * size + names.length * 32);
  const v = new DataView(out.buffer);
  out.set([0x57, 0x41, 0x44, 0x33]);
  v.setInt32(4, names.length, true);
  v.setInt32(8, 12 + names.length * size, true);
  names.forEach((name, i) => {
    out.fill(i + 1, 12 + i * size, 12 + (i + 1) * size);
    const entry = 12 + names.length * size + i * 32;
    v.setInt32(entry, 12 + i * size, true);
    v.setInt32(entry + 4, size, true);
    v.setInt32(entry + 8, size, true);
    v.setUint8(entry + 12, 0x43);
    out.set(new TextEncoder().encode(name), entry + 16);
  });
  return out;
}

/** A pack (a zip file) holding the files given, uncompressed. Their checksums are left at 0. */
export function pack(files: Readonly<Record<string, string>>): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const listed: Uint8Array[] = [];
  let at = 0;
  for (const [path, text] of Object.entries(files)) {
    const [name, data] = [enc.encode(path), enc.encode(text)];
    const header = (size: number, mark: number, sizes: number) => {
      const out = new Uint8Array(size + name.length);
      const v = new DataView(out.buffer);
      v.setUint32(0, mark, true);
      v.setUint32(sizes, data.length, true);
      v.setUint32(sizes + 4, data.length, true);
      v.setUint16(sizes + 8, name.length, true);
      out.set(name, size);
      return out;
    };
    const entry = header(46, 0x02014b50, 20);
    new DataView(entry.buffer).setUint32(42, at, true);
    const local = header(30, 0x04034b50, 18);
    parts.push(local, data);
    listed.push(entry);
    at += local.length + data.length;
  }
  const end = new Uint8Array(22);
  const v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, listed.length, true);
  v.setUint16(10, listed.length, true);
  v.setUint32(
    12,
    listed.reduce((sum, { length }) => sum + length, 0),
    true,
  );
  v.setUint32(16, at, true);
  return new Uint8Array(Buffer.concat([...parts, ...listed, end]));
}
