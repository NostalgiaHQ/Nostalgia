// What a server of each mode of the games whose library we build starts with: its command line, its configuration and
// what it loads. The record beside this file (.snapshot) is the same on every system. After a change that is meant:
// node --test --test-update-snapshots tests/built-games.test.ts
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { required as dodFiles } from '../src/games/dod/amxx.ts'
import { dodDriver } from '../src/games/dod/driver.ts'
import { dod } from '../src/games/dod/game.ts'
import type { GameDriver } from '../src/games/driver.ts'
import { supported } from '../src/games/goldsrc/amxx.ts'
import { library } from '../src/games/goldsrc/libraries.ts'
import { required as hldmFiles } from '../src/games/hldm/amxx.ts'
import { hldmDriver } from '../src/games/hldm/driver.ts'
import { hldm } from '../src/games/hldm/game.ts'
import { advertSprite, dodSpots, halfLifeSpots } from '../src/main/advert.ts'
import { build } from '../src/main/runtime.ts'
import type { Settings } from '../src/shared/games.ts'
import { writeSprite } from '../src/shared/sprite.ts'

const GAMES = [
  {
    game: hldm,
    driver: hldmDriver as GameDriver<Settings>,
    required: hldmFiles,
    spots: halfLifeSpots,
    own: ['valve/gfx.wad', 'valve/liblist.gam'],
    bots: [`halflife/${library('jk_botti_mm')}`, 'halflife/jk_botti/waypoints/crossfire.wpt'],
    botConfig: 'addons/jk_botti/jk_botti.cfg'
  },
  {
    game: dod,
    driver: dodDriver as GameDriver<Settings>,
    required: dodFiles,
    spots: dodSpots,
    own: ['valve/gfx.wad', 'dod/gfx.wad', 'dod/liblist.gam'],
    bots: [
      `dayofdefeat/${library('yapb')}`,
      ...['conf/gamedef.cfg', 'conf/difficulty.cfg', 'data/graph/dod_anzio.graph'].map(
        file => `dayofdefeat/yapb/${file}`
      )
    ],
    botConfig: 'addons/yapb/conf/yapb.cfg'
  }
]

/** The configuration a server reads, in its game's folder. */
const READ = [
  'server.cfg',
  'game.cfg',
  'addons/metamod/config.ini',
  'addons/metamod/plugins.ini',
  ...['amxx.cfg', 'modules.ini', 'plugins.ini'].map(file => `addons/amxmodx/configs/${file}`)
]

function write(file: string, text: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

/** How many files each folder has. */
function folders(root: string): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const entry of fs.readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const folder = path.relative(root, entry.parentPath).replaceAll('\\', '/') || '.'
    counts[folder] = (counts[folder] ?? 0) + 1
  }
  return Object.fromEntries(Object.entries(counts).toSorted(([a], [b]) => (a < b ? -1 : 1)))
}

/** Text without what differs from one system to the next: its libraries' names. */
const anySystem = (text: string): string =>
  text
    .replace(/_(amd64|arm64)\.(dylib|so|dll)\b/g, '_<arch>.<library>')
    .replace(/\.(dylib|so|dll)\b/g, '.<library>')
    .replace(/^(mac|linux|win32) /gm, '<system> ')

for (const { game, driver, required, spots, own, bots, botConfig } of GAMES)
  for (const mode of game.modes)
    test(`${game.name}, ${mode.name}: what its server starts with`, { skip: !build || !supported }, t => {
      const temp = (name: string) => {
        const made = fs.mkdtempSync(path.join(os.tmpdir(), `nostalgia-built-${name}-`))
        t.after(() => fs.rmSync(made, { recursive: true, force: true }))
        return made
      }
      const [root, bundle, folder] = [temp('root'), temp('bundle'), temp('game')]
      write(path.join(root, build?.[2] ?? ''), '')
      write(path.join(root, 'cstrike', 'dlls', build?.[3] ?? ''), '')
      for (const file of [...required(), ...bots]) write(path.join(bundle, file), file)
      const frame = new Uint8Array(32)
      const sprite = writeSprite({ width: 8, height: 4, frames: [frame], palette: new Uint8Array(768) })
      fs.writeFileSync(path.join(bundle, advertSprite), sprite)
      write(path.join(bundle, spots), '')
      const made = { ...driver.defaults(mode.id), folder }
      for (const file of [...own, `${driver.mod}/maps/${made.map}.bsp`]) write(path.join(folder, file), '')

      const launch = driver.plan(made, root, bundle, null, null)
      const files = path.join(root, driver.mod ?? '')
      const read = (file: string) =>
        fs.existsSync(path.join(files, file)) ? anySystem(fs.readFileSync(path.join(files, file), 'utf8')) : null
      t.assert.snapshot({
        args: launch.args.map(arg => anySystem(arg.replace(folder, '<game files>'))),
        bots: launch.bots,
        ...Object.fromEntries([...READ, botConfig].map(file => [file, read(file)?.split('\n') ?? 'none'])),
        folders: folders(files)
      })
    })
