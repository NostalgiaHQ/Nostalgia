// The builder's tablet of Tower Defence: made on the host's computer from the game's own hands, which we never ship.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { tabletModel } from '../native/tablet/tablet.ts'

const ROOT = path.join(import.meta.dirname, '../../..')
const BOMB = process.env.GAME_DATA_DIR && path.join(process.env.GAME_DATA_DIR, 'cstrike/models/v_c4.mdl')
const source = fs.readFileSync(path.join(ROOT, 'apps/server/native/plugins/nostalgia_td.sma'), 'utf8')

test('refuses a model that is not the one it knows', () => {
  assert.throws(() => tabletModel(new Uint8Array(4000)))
  assert.throws(() => tabletModel(new TextEncoder().encode('IDST')))
})

test('the page looks for the model that the plugin puts in hand', () => {
  const page = fs.readFileSync(path.join(ROOT, 'apps/web/lib/game/td/tablet.ts'), 'utf8')
  const model = /TABLET_MODEL\[\] = "([^"]+)"/.exec(source)?.[1]
  assert.ok(model)
  assert.ok(page.includes(`TABLET_MODEL = "${model}"`))
})

test('has the four corners of its screen, and both movements', { skip: !(BOMB && fs.existsSync(BOMB)) }, () => {
  const made = tabletModel(fs.readFileSync(BOMB!))
  const view = new DataView(made.buffer, made.byteOffset, made.byteLength)
  const int = (at: number) => view.getInt32(at, true)
  assert.equal(int(72), made.length)
  assert.equal(int(164), 2)
  assert.equal(int(212), 4)
})
