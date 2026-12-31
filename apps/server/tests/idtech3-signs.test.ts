import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { advertSprite, quake3Spots } from '../src/main/advert.ts'
import { MAX_SIGNS, packSigns, SIGNS_PACK, signsPack, signsText } from '../src/games/idtech3/advert-pack.ts'
import { tga } from '../src/games/idtech3/tga.ts'
import { parseSpots } from '../src/shared/advert-spots.ts'
import { writeSprite } from '../src/shared/sprite.ts'
import { unpacked } from './unpacked.ts'

/** A picture of two by two: red and green over blue and white, or with a see-through last corner. */
function sprite(format: 'normal' | 'alphatest' = 'normal'): Uint8Array {
  const palette = new Uint8Array(768)
  palette.set([255, 0, 0, 0, 255, 0, 0, 0, 255, 250, 250, 250])
  const last = format === 'alphatest' ? 255 : 3
  return writeSprite({ width: 2, height: 2, frames: [new Uint8Array([0, 1, 2, last])], palette, format })
}

const SPOTS = '[q3dm17]\n-320 692 480 0 0 0 128 64 200\n[q3dm1]\n1220 660 176 0 180 0 128 64\n'

test('a picture becomes a TGA from its lowest row up, in blue, green, red and opacity', () => {
  const file = tga(1, 2, new Uint8Array([1, 2, 3, 255, 4, 5, 6, 0]))
  assert.deepEqual([file[2], file.readUInt16LE(12), file.readUInt16LE(14), file[16]], [2, 1, 2, 32])
  assert.equal(file[17]! & 0x20, 0, 'the game takes no file that starts at the top')
  assert.deepEqual([...file.subarray(18)], [6, 5, 4, 0, 3, 2, 1, 255])
  assert.throws(() => tga(2, 2, new Uint8Array(4)), RangeError)
})

test("the pack has the picture, its shader and a file for each map with the game code's nine numbers", () => {
  const files = unpacked(signsPack(sprite(), parseSpots(SPOTS)))
  assert.deepEqual(Object.keys(files), [
    'gfx/nostalgia/sign.tga',
    'scripts/nostalgia_signs.shader',
    'signs/q3dm1.txt',
    'signs/q3dm17.txt'
  ])
  assert.equal(files['signs/q3dm17.txt']!.toString(), '-320 692 480 0 0 0 128 64 200\n')
  assert.equal(files['signs/q3dm1.txt']!.toString(), '1220 660 176 0 180 0 128 64 255\n', 'at full brightness')
  assert.deepEqual([...files['gfx/nostalgia/sign.tga']!.subarray(18, 22)], [255, 0, 0, 255], 'blue, at the bottom left')
  const shader = files['scripts/nostalgia_signs.shader']!.toString()
  assert.match(shader, /^nostalgia\/sign\n\{/)
  // The engine drops a whole shader for one word it doesn't know, and draws its own picture instead.
  const known =
    /^(cull none|polygonOffset|nopicmip|clampmap gfx\/nostalgia\/sign\.tga|rgbGen vertex|alphaFunc GE128|[{}])$/
  for (const line of shader.trim().split('\n').slice(1)) assert.match(line.trim(), known)
  assert.doesNotMatch(shader, /alphaFunc/)
})

test('a see-through picture lets the wall show', () => {
  const files = unpacked(signsPack(sprite('alphatest'), parseSpots(SPOTS)))
  assert.match(files['scripts/nostalgia_signs.shader']!.toString(), /alphaFunc GE128/)
})

test('a map has no more signs than the game code hangs', () => {
  const [spot] = parseSpots(SPOTS).get('q3dm1')!
  assert.equal(
    signsText(Array.from({ length: MAX_SIGNS + 3 }, () => spot!))
      .trim()
      .split('\n').length,
    MAX_SIGNS
  )
})

test('the signs of the app are packed where the server reads them, written again only when they change', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-signs-'))
  const [bundle, folder] = [path.join(temp, 'bundle'), path.join(temp, 'home', 'demoq3')]
  const put = (name: string, data: string | Uint8Array) => {
    fs.mkdirSync(path.dirname(path.join(bundle, name)), { recursive: true })
    fs.writeFileSync(path.join(bundle, name), data)
  }
  const file = path.join(folder, SIGNS_PACK)
  put(advertSprite, sprite())
  packSigns(folder, bundle, quake3Spots)
  assert.ok(!fs.existsSync(file), 'a bundle from before the signs has no spots')

  put(quake3Spots, SPOTS)
  packSigns(folder, bundle, quake3Spots)
  const old = new Date(Date.UTC(2020, 0, 1))
  fs.utimesSync(file, old, old)
  packSigns(folder, bundle, quake3Spots)
  assert.equal(fs.statSync(file).mtimeMs, old.getTime(), 'the same signs')
  put(advertSprite, sprite('alphatest'))
  packSigns(folder, bundle, quake3Spots)
  assert.notEqual(fs.statSync(file).mtimeMs, old.getTime(), 'another picture')

  packSigns(folder, null, quake3Spots)
  assert.ok(!fs.existsSync(file), 'an app without the bundle has no signs')
  packSigns(folder, null, quake3Spots)
  fs.rmSync(temp, { recursive: true, force: true })
})
