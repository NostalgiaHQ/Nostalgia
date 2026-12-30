// The files in a pk3 (a zip archive), read as its directory says, with every length, place and checksum looked at.
import assert from 'node:assert/strict'
import zlib from 'node:zlib'

export function unpacked(archive: Buffer): Record<string, Buffer> {
  const end = archive.length - 22
  assert.equal(archive.readUInt32LE(end), 0x06054b50, 'the archive ends with its end record')
  let at = archive.readUInt32LE(end + 16)
  assert.equal(at + archive.readUInt32LE(end + 12), end, 'the directory runs up to the end record')
  const files: Record<string, Buffer> = {}
  for (let index = 0; index < archive.readUInt16LE(end + 10); index++) {
    assert.equal(archive.readUInt32LE(at), 0x02014b50, 'a directory record')
    const length = archive.readUInt16LE(at + 28)
    const name = archive.toString('utf8', at + 46, at + 46 + length)
    const local = archive.readUInt32LE(at + 42)
    assert.equal(archive.readUInt32LE(local), 0x04034b50, "the file's own header is where the directory says")
    assert.equal(archive.toString('utf8', local + 30, local + 30 + archive.readUInt16LE(local + 26)), name)
    const start = local + 30 + length + archive.readUInt16LE(local + 28)
    const data = zlib.inflateRawSync(archive.subarray(start, start + archive.readUInt32LE(at + 20)))
    assert.equal(data.length, archive.readUInt32LE(at + 24))
    assert.equal(zlib.crc32(data), archive.readUInt32LE(at + 16))
    files[name] = data
    at += 46 + length + archive.readUInt16LE(at + 30) + archive.readUInt16LE(at + 32)
  }
  assert.equal(at, end)
  return files
}
