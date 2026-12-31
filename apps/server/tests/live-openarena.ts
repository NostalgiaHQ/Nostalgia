// Installs the real engine and OpenArena's game code from their pinned releases into a temporary folder, then runs a
// server of each mode the way Nostalgia Server does: bots fill it and score, settings saved while it runs reach it, it
// changes map, and it stops cleanly. Nothing is drawn. It needs network access to GitHub, and:
//   OPENARENA_DATA_DIR   a folder with the game's packs in baseoa/. Without it they are downloaded too, 308 MB
// Name modes to run only those: node tests/live-openarena.ts oactf oaelim
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { query, queryPlayers } from '../src/games/idtech3/query.ts'
import { defaults, validate } from '../src/games/openarena/config.ts'
import { downloadPacks } from '../src/games/openarena/download.ts'
import { engine } from '../src/games/openarena/engine.ts'
import { hasGameData } from '../src/games/openarena/game-folder.ts'
import { plan } from '../src/games/openarena/launch.ts'
import { GAME_TYPES, type OpenArenaMode } from '../src/games/openarena/modes.ts'
import { Server } from '../src/main/server.ts'

const PORT = Number(process.env.LIVE_PORT ?? 27971)
const MODES = Object.keys(GAME_TYPES) as OpenArenaMode[]
/** The bots' lines the server must never write: a map or a game module it can't run. */
const BROKEN = /ERROR|Couldn't load|VM_Create.*failed|Bad game type/

/** Waits until `check` returns something, looking four times a second, or fails saying what it waited for. */
async function until<T>(what: string, seconds: number, check: () => Promise<T | false | undefined> | T): Promise<T> {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await delay(250)) {
    const value = await check()
    if (value) return value as T
  }
  throw Error(`Timed out after ${seconds} s waiting for ${what}.`)
}

async function checkMode(mode: OpenArenaMode, folder: string, root: string): Promise<string> {
  const server = new Server(settings => plan(settings, root))
  const settings = validate({
    ...defaults(mode),
    name: 'Nostalgia OpenArena Live',
    folder,
    port: PORT,
    joinPassword: 'moss-42',
    bots: { enabled: true, fill: mode === 'oaduel' ? 2 : 6, skill: 4, playWhenEmpty: true }
  })
  const said = (pattern: RegExp) => server.logs.some(({ message }) => pattern.test(message))
  /** Waits until the running game says this console variable has this value. */
  const has = (name: string, value: string) =>
    until(`${name} to be ${value}`, 10, () => {
      server.console().send(name)
      return said(new RegExp(`"${name}" is:?\\s*"${value}`))
    })
  try {
    await server.start(settings)
    const on = (map: string) =>
      until(`${mode} on ${map}`, 30, async () => {
        const found = server.state.status === 'Online' && (await query(PORT))
        return found && found.map === map && found
      })
    assert.equal((await on(settings.map)).slots, settings.slots)
    await has('g_gametype', String(GAME_TYPES[mode]))
    await has('g_password', 'moss-42')
    const { fill } = settings.bots
    const players = await until(`${mode}'s bots to join and score`, 60, async () => {
      const found = await queryPlayers(PORT)
      return found?.length === fill && found.some(({ score }) => score > 0) && found
    })
    server.say('Hi all')
    await until("the host's message in the chat", 10, () => server.chat.some(({ text }) => text === 'Hi all'))

    const limits = { ...settings.limits, minutes: 25, captures: 3, rounds: 5 }
    server.configure({ ...settings, name: 'Nostalgia Renamed', limits })
    await has('timelimit', '25')
    if (mode === 'oactf' || mode === 'oaelim') await has('capturelimit', mode === 'oaelim' ? '5' : '3')
    await until('the new name', 10, async () => (await query(PORT))?.name === 'Nostalgia Renamed')

    const next = settings.pool.map(({ map }) => map).find(map => map !== settings.map)
    assert.ok(next, `${mode} has another map in its rotation`)
    server.changeMap(next)
    await on(next)
    await until('the bots on the next map', 30, async () => (await queryPlayers(PORT))?.length === fill)
    const broken = server.logs.filter(({ message }) => BROKEN.test(message)).map(({ message }) => message)
    assert.deepEqual(broken, [], 'the server writes no error')

    const child = server.run?.child
    await server.stop()
    assert.equal(child?.signalCode, null, 'the engine quit when told to, without being killed')
    assert.equal(await query(PORT), undefined)
    return `${settings.map} then ${next}, ${players.length} bots, best score ${Math.max(...players.map(p => p.score))}`
  } catch (error) {
    console.log(
      server.logs
        .slice(-40)
        .map(({ message }) => message)
        .join('\n')
    )
    throw error
  } finally {
    const child = server.run?.child
    if (child && child.exitCode === null) child.kill('SIGKILL')
  }
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-openarena-live-'))
try {
  const folder = process.env.OPENARENA_DATA_DIR ?? path.join(work, 'game')
  const log = (message: string) => console.log(message)
  if (!hasGameData(folder)) await downloadPacks(folder, log, new AbortController().signal, () => {})
  const root = path.join(work, 'engine')
  await engine.install(root, log)
  assert.equal(engine.outdated(root), false)
  const named = process.argv.slice(2)
  for (const mode of MODES.filter(id => !named.length || named.includes(id))) {
    const began = Date.now()
    const found = await checkMode(mode, folder, root)
    console.log(`${mode}: ${found} (${((Date.now() - began) / 1000).toFixed(0)} s)`)
  }
  console.log('Live OpenArena checks passed.')
} finally {
  fs.rmSync(work, { recursive: true, force: true })
}
