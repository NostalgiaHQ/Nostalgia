// Installs the real engine, CS server module and YaPB from the pinned engine release into a temporary folder, then runs
// a real server the way Nostalgia Server does: bots fill it, settings saved while it runs reach it, and it stops
// cleanly. CI runs this on Linux and Windows; it runs on macOS too. A Half-Life Deathmatch server then runs on the same
// engine, with the library native/build.py made, a Day of Defeat one with its library, and an Enemy Territory one on
// its own engine. It needs these:
//   GAME_DATA_DIR or server-data    the folder holding valve/ and cstrike/ (Valve's game data, never committed), with
//                                   de_dust2 and crossfire
//   DOD_DATA_DIR or that folder     the one holding valve/ and dod/, with dod_anzio and dod_glider. Only CI must have
//                                   it: elsewhere, Day of Defeat's checks are skipped without it, and say so
//   ET_DATA_DIR                     the folder holding etmain/ with Enemy Territory's packs. Without it that game's
//                                   checks are skipped, in CI too, and say so
//   network access                  to GitHub, for the engine downloads and YaPB's navigation graph
// Set NOSTALGIA_ENGINE to an installed engine folder to copy it instead of downloading, NOSTALGIA_ET_SEED to one of
// Enemy Territory's, and LIVE_CONSOLE=xrcon to reach the console the Windows way (XRCON and the engine log) on another
// system.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import type { Cs16Settings as Settings } from '../src/games/cs16/settings.ts'
import { bundleName, supported } from '../src/games/goldsrc/amxx.ts'
import { defaults } from '../src/main/config.ts'
import { validate } from './cs16.ts'
import type { ConsoleKind } from '../src/main/console.ts'
import { plan } from '../src/games/cs16/launch.ts'
import { names } from '../src/games/bots.ts'
import { query, queryPlayers } from '../src/games/goldsrc/query.ts'
import * as dod from '../src/games/dod/config.ts'
import { hasGameData as hasDod } from '../src/games/dod/game-folder.ts'
import { dodServer } from '../src/games/dod/driver.ts'
import { library as dodLibrary } from '../src/games/dod/library.ts'
import * as et from '../src/games/et/config.ts'
import { install as installEt, installed as etInstalled } from '../src/games/et/engine.ts'
import { hasGameData as hasEt } from '../src/games/et/game-folder.ts'
import { plan as planEt } from '../src/games/et/launch.ts'
import * as hldm from '../src/games/hldm/config.ts'
import { hldmServer } from '../src/games/hldm/driver.ts'
import { BUNDLE_FOLDER, libraryName } from '../src/games/hldm/library.ts'
import { query as queryStatus } from '../src/games/idtech3/query.ts'
import { botsInstalled, install, installBots, installed } from '../src/main/runtime.ts'
import { Server } from '../src/main/server.ts'

const { plan: planDod } = dodServer
const { plan: planHldm } = hldmServer

const SERVER_APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const GAME = path.resolve(process.env.GAME_DATA_DIR ?? path.join(SERVER_APP, 'server-data'))
const DOD = path.resolve(process.env.DOD_DATA_DIR ?? GAME)
const ET = process.env.ET_DATA_DIR ? path.resolve(process.env.ET_DATA_DIR) : ''
const PORT = Number(process.env.LIVE_PORT ?? 27061)
// Where AMX Mod X is built (Apple Silicon, Linux x64, Windows x64), Nostalgia Server always runs it, so YaPB loads through
// Metamod there. Elsewhere it loads with -dll.
const BUNDLE = supported ? path.join(SERVER_APP, 'build', bundleName) : null
const CONSOLE = process.env.LIVE_CONSOLE as ConsoleKind | undefined

/** Waits until `check` returns something, polling each second, or fails saying what it waited for. */
async function until<T>(
  what: string,
  seconds: number,
  check: () => Promise<T | false | undefined> | T | false | undefined
): Promise<T> {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await delay(1000)) {
    const value = await check()
    if (value !== undefined && value !== false) return value
  }
  throw Error(`Timed out after ${seconds} s waiting for ${what}.`)
}

/**
 * Stops `server`, and checks that its engine quit by itself: Stop kills it after a few seconds, and reports Offline either
 * way. `ask` is the game's status query, which nothing answers afterwards.
 */
async function stop(server: Server, ask: () => Promise<unknown>): Promise<void> {
  const engine = server.run?.child
  assert.ok(engine, 'the server runs the engine')
  await Promise.race([
    server.stop(),
    delay(15000).then(() => {
      throw Error('The server did not stop in 15 s.')
    })
  ])
  assert.equal(engine.signalCode, null, 'the engine quit when told to, without being killed')
  assert.equal(server.state.status, 'Offline')
  assert.equal(await ask(), undefined)
}

/** The host's message goes out as one line, whatever it holds, and comes back over the engine's log. */
async function checkChat(server: Server): Promise<void> {
  server.say('Hi; echo SPLIT // "all" of you')
  await until("the host's message in the chat", 10, () =>
    server.chat.some(({ from, text }) => from === 'server' && text === "Hi; echo SPLIT // 'all' of you")
  )
  assert.ok(!server.logs.some(({ message }) => message.trim() === 'SPLIT'), 'nothing in a message runs as a command')
}

/** Never leaves a server behind, whatever failed. */
async function kill(server: Server): Promise<void> {
  const child = server.run?.child
  if (child && child.exitCode === null) {
    child.kill('SIGKILL')
    await delay(1000)
  }
}

/** A Half-Life Deathmatch server on the engine in `root`: it starts, takes a rule while it runs, and stops. */
async function checkHalfLife(root: string): Promise<void> {
  const server = new Server(settings => ({
    ...planHldm(settings, root, BUNDLE),
    ...(CONSOLE ? { console: CONSOLE } : {})
  }))
  server.on('log', ({ level, message }) => console.log(`[half-life ${level}] ${message}`))
  try {
    const settings = hldm.validate({
      ...hldm.defaults('hltdm'),
      name: 'Nostalgia Half-Life Live',
      folder: GAME,
      port: PORT,
      map: 'crossfire',
      // They come with the plugins, on the systems those are built for.
      bots: { enabled: !!BUNDLE, fill: 6, skill: 4, playWhenEmpty: true }
    })
    await server.start(settings)
    const online = await until(
      'the Half-Life server to answer queries',
      90,
      () => server.state.status === 'Online' && query(PORT, 'valve')
    )
    assert.equal(online.map, 'crossfire')
    // Without the plugins the engine's own `say` takes it, which can't have a semicolon.
    if (BUNDLE) await checkChat(server)
    const library = libraryName()
    if (BUNDLE && library) {
      assert.deepEqual(
        fs.readFileSync(path.join(root, 'valve', 'dlls', library)),
        fs.readFileSync(path.join(BUNDLE, BUNDLE_FOLDER, library)),
        'the server runs the library this build made'
      )
    }
    if (settings.bots.enabled) {
      const players = await until("Half-Life's bots to join, fight and score", 90, async () => {
        const found = await queryPlayers(PORT)
        return found?.length === settings.bots.fill && found.some(player => player.score > 0) && found
      })
      assert.ok(
        players.every(player => names.includes(player.name)),
        'every player is a bot'
      )
      assert.equal((await query(PORT, 'valve'))?.bots, settings.bots.fill)
      // They make room: as many leave as should, and no more. Xash3D still names a player who left, so a count can go wrong.
      server.configure({ ...settings, bots: { ...settings.bots, fill: 3 } })
      const bots = async () => (await query(PORT, 'valve'))?.bots
      await until("three of Half-Life's bots", 30, async () => (await bots()) === 3)
      await delay(3000)
      assert.equal(await bots(), 3, 'the other three stay')
      // Turned off while the server runs, they leave.
      server.configure({ ...settings, bots: { ...settings.bots, enabled: false } })
      await until("Half-Life's bots to leave", 30, async () => (await query(PORT, 'valve'))?.players === 0)
    }
    server.configure({ ...settings, name: 'Nostalgia Half-Life Renamed', bots: { ...settings.bots, enabled: false } })
    await until(
      "the Half-Life server's new name",
      20,
      async () => (await query(PORT, 'valve'))?.name === 'Nostalgia Half-Life Renamed'
    )
    await stop(server, () => query(PORT, 'valve'))
    console.log('Live Half-Life checks passed.')
  } finally {
    await kill(server)
  }
}

/** A Day of Defeat server on the engine in `root`: it starts, takes rules while it runs, changes map, and stops. */
async function checkDayOfDefeat(root: string): Promise<void> {
  if (!hasDod(DOD) && !process.env.CI) return console.log(`Skipped Day of Defeat: ${DOD} lacks its files.`)
  const server = new Server(settings => ({
    ...planDod(settings, root, BUNDLE),
    ...(CONSOLE ? { console: CONSOLE } : {})
  }))
  server.on('log', ({ level, message }) => console.log(`[day of defeat ${level}] ${message}`))
  /** Waits until the running game says this console variable has this value. */
  const has = (cvar: string, value: string) =>
    until(`${cvar} to be ${value}`, 20, () => {
      server.console().send(cvar)
      return server.logs.some(({ message }) => new RegExp(`"?${cvar}"? is "${value}"`).test(message))
    })
  try {
    const { rules, ...base } = dod.defaults()
    const settings = dod.validate({
      ...base,
      rules: { ...rules, minutes: 25, classes: { ...rules.classes, snipers: 1 } },
      name: 'Nostalgia Day of Defeat Live',
      folder: DOD,
      port: PORT,
      map: 'dod_anzio',
      // They come with the plugins, on the systems those are built for.
      bots: { enabled: !!BUNDLE, fill: 6, skill: 4, playWhenEmpty: true }
    })
    await server.start(settings)
    const on = (map: string) =>
      until(`the Day of Defeat server on ${map}`, 90, async () => {
        const found = server.state.status === 'Online' && (await query(PORT, 'dod'))
        return found && found.map === map && found
      })
    assert.equal((await on('dod_anzio')).slots, settings.slots)
    const file = dodLibrary.fileName()
    if (BUNDLE && file) {
      assert.deepEqual(
        fs.readFileSync(path.join(root, 'dod', 'dlls', file)),
        fs.readFileSync(path.join(BUNDLE, 'dayofdefeat', file)),
        'the server runs the library this build made'
      )
    }
    if (BUNDLE) {
      await checkChat(server)
      await until('the plugins to start', 20, () => server.state.amxxLoaded && !server.state.unconfirmed?.length)
    }
    const bots = async () => (await query(PORT, 'dod'))?.bots
    if (settings.bots.enabled) await until("six of Day of Defeat's bots", 60, async () => (await bots()) === 6)
    await has('mp_timelimit', '25')
    await has('mp_limitaxisscopedkar', '1')
    const { classes } = settings.rules
    server.configure({ ...settings, rules: { ...settings.rules, classes: { ...classes, rockets: 0 } } })
    await has('mp_limitaxispschreck', '0')
    // The rules outlast the map, which has a file of Valve's own that the game reads after server.cfg.
    server.changeMap('dod_glider')
    await on('dod_glider')
    server.logs.length = 0
    await has('mp_limitaxispschreck', '0')
    await has('mp_limitaxisscopedkar', '1')
    if (settings.bots.enabled) {
      // They come to the next map too, make room, and leave once turned off.
      await until("Day of Defeat's bots on the next map", 60, async () => (await bots()) === 6)
      server.configure({ ...settings, bots: { ...settings.bots, fill: 3 } })
      await until("three of Day of Defeat's bots", 30, async () => (await bots()) === 3)
      server.configure({ ...settings, bots: { ...settings.bots, enabled: false } })
      await until("Day of Defeat's bots to leave", 30, async () => (await bots()) === 0)
    }
    await stop(server, () => query(PORT, 'dod'))
    console.log('Live Day of Defeat checks passed.')
  } finally {
    await kill(server)
  }
}

/**
 * An Enemy Territory server on its own engine, installed into `root`: it starts, its bots join, a save reaches it through
 * its remote console, it changes its map, and it stops.
 */
async function checkEnemyTerritory(root: string, log: (message: string, level?: string) => void): Promise<void> {
  if (!hasEt(ET))
    return console.log(`Skipped Enemy Territory: ${ET || 'ET_DATA_DIR, which is not set,'} lacks its files.`)
  if (process.env.NOSTALGIA_ET_SEED) fs.cpSync(process.env.NOSTALGIA_ET_SEED, root, { recursive: true })
  else await installEt(root, log)
  assert.ok(etInstalled(root), "Enemy Territory's engine is installed")
  const server = new Server(settings => planEt(settings, root))
  server.on('log', ({ level, message }) => console.log(`[enemy territory ${level}] ${message}`))
  try {
    const settings = et.validate({
      ...et.defaults(),
      name: 'Nostalgia Enemy Territory Live',
      folder: ET,
      port: PORT,
      map: 'oasis',
      bots: { enabled: true, fill: 4, skill: 2, playWhenEmpty: true }
    })
    await server.start(settings)
    const on = (map: string) =>
      until(`the Enemy Territory server on ${map}`, 120, async () => {
        const found = server.state.status === 'Online' && (await queryStatus(PORT))
        return found && found.map === map && found
      })
    const bots = async () => (await queryStatus(PORT))?.bots
    assert.equal((await on('oasis')).slots, settings.slots)
    await until("four of Enemy Territory's bots", 60, async () => (await bots()) === 4)
    const renamed = { ...settings, name: 'Nostalgia Enemy Territory Renamed', bots: { ...settings.bots, fill: 2 } }
    server.configure(renamed)
    await until('its new name', 20, async () => (await queryStatus(PORT))?.name === renamed.name)
    await until("two of Enemy Territory's bots", 30, async () => (await bots()) === 2)
    server.changeMap('goldrush')
    await on('goldrush')
    await until("Enemy Territory's bots on the next map", 60, async () => (await bots()) === 2)
    server.changeMap('siauliai')
    await on('siauliai')
    await until("Enemy Territory's bots on Nostalgia's own map", 60, async () => (await bots()) === 2)
    await stop(server, () => queryStatus(PORT))
    console.log('Live Enemy Territory checks passed.')
  } finally {
    await kill(server)
  }
}

async function main(): Promise<void> {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-live-'))
  const root = path.join(temp, 'engine-v1')
  const server = new Server(settings => ({ ...plan(settings, root, BUNDLE), ...(CONSOLE ? { console: CONSOLE } : {}) }))
  server.on('log', ({ level, message }) => console.log(`[${level}] ${message}`))
  try {
    const log = (message: string, level = 'info') => console.log(`[install ${level}] ${message}`)
    if (process.env.NOSTALGIA_ENGINE) {
      fs.cpSync(process.env.NOSTALGIA_ENGINE, root, { recursive: true })
      // An engine installed before Nostalgia Server shipped bots gets them as the app would add them.
      if (!botsInstalled(root)) await installBots(root, log)
    } else {
      await install(root, log)
    }
    assert.ok(installed(root), 'the engine and CS server module are installed')
    assert.ok(botsInstalled(root), 'YaPB is installed')

    const settings: Settings = validate({
      ...defaults(),
      name: 'Nostalgia Server Live',
      folder: GAME,
      port: PORT,
      bots: { enabled: true, fill: 4, skill: 1, playWhenEmpty: true, team: 'any' }
    })
    await server.start(settings)
    assert.equal(server.state.error, undefined)
    const online = await until(
      'the server to answer queries',
      90,
      () => server.state.status === 'Online' && query(PORT, 'cstrike')
    )
    console.log('Online:', online)
    if (BUNDLE) {
      await until('AMX Mod X to load', 30, () => server.state.amxxLoaded)
      console.log('AMX Mod X loaded.')
      await checkChat(server)
    }

    // Fill to 4 on an empty server that doesn't wait for a person: 4 bots.
    await until('4 bots', 120, async () => (await query(PORT, 'cstrike'))?.bots === 4)
    console.log('4 bots joined.')

    // Saving while running goes through the server's console: the name at once, then the bot quota.
    const renamed: Settings = {
      ...settings,
      name: 'Nostalgia Server Live Renamed',
      bots: { ...settings.bots, fill: 2 }
    }
    server.configure(renamed)
    await until('the new name', 20, async () => (await query(PORT, 'cstrike'))?.name === renamed.name)
    await until('2 bots after lowering the fill', 90, async () => (await query(PORT, 'cstrike'))?.bots === 2)
    console.log('Live changes reached the server.')

    assert.ok(
      server.logs.some(entry => entry.level === 'output'),
      'the console shows the server output'
    )
    await stop(server, () => query(PORT, 'cstrike'))
    console.log('Live server checks passed.')
    await checkHalfLife(root)
    await checkDayOfDefeat(root)
    await checkEnemyTerritory(path.join(temp, 'et-engine-v1'), log)
  } finally {
    await kill(server)
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
