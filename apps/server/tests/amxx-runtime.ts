// Runs the Pawn checks from native/checks in a headless dedicated server with the built AMX Mod X bundle, then fails
// on any check that reports a failure or never reports. It needs three things this machine may not have:
//   npm run build:amxx                  the bundle with its checks (Apple Silicon or Linux x64)
//   NOSTALGIA_ENGINE or .cache/dev-server/engine   an installed engine (npm run dev:server installs one)
//   GAME_DATA_DIR or server-data        the folder holding valve/ and cstrike/
//   DOD_DATA_DIR or that folder         the one holding valve/ and dod/, for the Day of Defeat checks
// The engine is copied to a temporary folder, so a running dev server is not touched. Set CHECK_LOG to a file path
// to keep the whole server log (each game mode's server goes to the same path with its own ending, such as
// .zombie-infection), CHECK_GROUP to run one group of the checks (check-groups.ts), and CHECK_CONSOLE=xrcon to read the
// server's output the Windows way (from the engine's log) on another system.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { type TestOptions } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { bundleName } from '../src/games/goldsrc/amxx.ts'
import { defaults } from '../src/main/config.ts'
import { type ConsoleKind, consoleKind, logFile, tailLines } from '../src/main/console.ts'
import { plan } from '../src/games/cs16/launch.ts'
import { defaults as dodDefaults } from '../src/games/dod/config.ts'
import { hasGameData as hasDod } from '../src/games/dod/game-folder.ts'
import { dodServer } from '../src/games/dod/driver.ts'
import { catalog as dodCatalog } from '../src/games/dod/plugins.ts'
import type { Launch } from '../src/games/driver.ts'
import type { Mod } from '../src/games/goldsrc/query.ts'
import { defaults as hldmDefaults } from '../src/games/hldm/config.ts'
import { hldmServer } from '../src/games/hldm/driver.ts'
import { catalog as hldmCatalog } from '../src/games/hldm/plugins.ts'
import { libraryNames } from '../src/games/goldsrc/libraries.ts'
import { quickXp, savedXp } from '../src/games/cs16/war3.ts'
import type { PluginOptions } from '../src/games/goldsrc/settings.ts'
import { type CheckGroup, readGroup } from './check-groups.ts'

const { plan: planDod } = dodServer
const { plan: planHldm } = hldmServer

const SERVER_APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BUNDLE = path.join(SERVER_APP, 'build', bundleName)
const CHECKS = path.join(BUNDLE, 'checks')
const ENGINE = path.resolve(
  process.env.NOSTALGIA_ENGINE ?? path.join(SERVER_APP, '..', '..', '.cache', 'dev-server', 'engine')
)
const GAME = path.resolve(process.env.GAME_DATA_DIR ?? path.join(SERVER_APP, 'server-data'))
const DOD = path.resolve(process.env.DOD_DATA_DIR ?? GAME)
const PORT = Number(process.env.CHECK_PORT ?? 27190)
const TIMEOUT = 60_000
const editorCheck = 'check_advert_editor.amxx'
// Turns on admin for players on the server's own computer. AMX Mod X gives every fake client that address, so in the
// shared run the idle check's ordinary player would be an admin too.
const localAdminCheck = 'check_local_admin.amxx'
const ownRun = [editorCheck, localAdminCheck]
// On Windows the engine prints to a console window of its own, not to its standard streams. Its log has every line.
const FROM_LOG = ((process.env.CHECK_CONSOLE as ConsoleKind | undefined) ?? consoleKind) === 'xrcon'

/** Reads `[check] loaded|expect|pass|fail` lines into the plugins that loaded and a result per check. */
export function readChecks(log: string): {
  loaded: string[]
  expected: string[]
  passed: string[]
  failed: Map<string, string>
} {
  const loaded: string[] = []
  const expected: string[] = []
  const passed: string[] = []
  const failed = new Map<string, string>()
  for (const line of log.split('\n')) {
    const match = /\[check\] (loaded|expect|pass|fail) ([^:\r]+)(?:: (.*))?/.exec(line)
    if (!match) continue
    const [, kind, name = '', detail = ''] = match
    if (kind === 'loaded') loaded.push(name.trim())
    else if (kind === 'expect') expected.push(name.trim())
    else if (kind === 'pass') passed.push(name.trim())
    else failed.set(name.trim(), detail)
  }
  return { loaded, expected, passed, failed }
}

const missing = [
  [fs.existsSync(path.join(CHECKS, 'zombie_plague')), 'the AMX Mod X checks (npm run build:amxx)'],
  [fs.existsSync(path.join(ENGINE, 'cstrike', 'dlls')), `an engine at ${ENGINE}`],
  [fs.existsSync(path.join(GAME, 'cstrike', 'liblist.gam')), `game data at ${GAME}`]
]
  .filter(([ok]) => !ok)
  .map(([, what]) => what)

/** The server's log, the check plugins it ran, and how it ended when it exited on its own. */
type Run = { log: string; checks: string[]; exit?: string }

/**
 * Starts a headless server with these plugins, set as `options` says, and the check plugins in a folder of the bundle,
 * and returns its log once every check has reported, the server has exited or the time is up.
 */
const runChecks = (
  plugins: string[],
  folder: string,
  setup: (addons: string) => void = () => {},
  options: PluginOptions = {},
  only?: string
): Promise<Run> =>
  runGame(
    'cstrike',
    root =>
      plan(
        {
          ...defaults(),
          name: 'Nostalgia Server checks',
          map: 'de_dust2',
          // A slot for every fake client the checks add at once, with room to spare: CStrike's, CSX's two, the menus',
          // the shield's, War3FT's, the idle admin and player, the three namesakes (check_player_names) and the
          // admin whose HUD is reset (check_admin_role_sent).
          slots: 14,
          port: PORT,
          folder: GAME,
          amxx: { enabled: true, plugins, options }
        },
        root,
        BUNDLE
      ),
    folder,
    setup,
    only
  )

/** The same for a server of the game in the folder `mod`, which `planIn` plans in an engine folder. */
async function runGame(
  mod: Mod,
  planIn: (root: string) => Launch,
  folder: string,
  setup: (addons: string) => void = () => {},
  only?: string
): Promise<Run> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-checks-'))
  try {
    fs.cpSync(ENGINE, root, {
      recursive: true,
      verbatimSymlinks: true,
      filter: source => path.relative(ENGINE, source) !== path.join(mod, 'addons')
    })
    const launch = planIn(root)

    const addons = path.join(root, mod, 'addons', 'amxmodx')
    const checks = fs
      .readdirSync(folder)
      // Some checks need a server of their own.
      .filter(file => file.endsWith('.amxx') && (only ? file === only : !ownRun.includes(file)))
      .sort()
    for (const file of checks) fs.copyFileSync(path.join(folder, file), path.join(addons, 'plugins', file))
    fs.appendFileSync(path.join(addons, 'configs', 'plugins.ini'), checks.join('\n') + '\n')
    setup(addons)

    const args = FROM_LOG ? [...launch.args, '-log', 'engine'] : launch.args
    const child = spawn(launch.file, args, { windowsHide: true, ...launch.options, stdio: ['ignore', 'pipe', 'pipe'] })
    let exit: string | undefined
    const exited = new Promise<void>(resolve =>
      child.once('exit', (code, signal) => {
        exit ??= `the server exited (${signal ?? code})`
        resolve()
      })
    )
    let log = ''
    // What the engine printed to its streams on Windows, where the log is read instead: only shown if it exits early.
    let streams = ''
    let tail: { stop(): Promise<void> } | undefined
    await new Promise<void>(resolve => {
      const timer = setTimeout(resolve, TIMEOUT)
      // Checks announce themselves when plugins load. None after 20 seconds means a plugin failed to load.
      const quiet = setTimeout(() => {
        if (!readChecks(log).expected.length) resolve()
      }, 20_000)
      const read = (text: string) => {
        log += text
        const { expected, passed, failed } = readChecks(log)
        if (expected.length && expected.every(name => passed.includes(name) || failed.has(name))) {
          clearTimeout(timer)
          clearTimeout(quiet)
          resolve()
        }
      }
      if (FROM_LOG) {
        for (const stream of [child.stdout, child.stderr]) {
          stream.on('data', (chunk: Buffer) => {
            streams += chunk.toString()
          })
        }
        tail = tailLines(path.join(root, logFile), text => read(text + '\n'))
      } else {
        child.stdout.on('data', (chunk: Buffer) => read(chunk.toString()))
        child.stderr.on('data', (chunk: Buffer) => read(chunk.toString()))
      }
      void exited.then(() => {
        clearTimeout(timer)
        clearTimeout(quiet)
        resolve()
      })
    })
    exit ??= ''
    child.kill('SIGKILL')
    // Windows keeps an exiting program's files open, so the folder is removed once it is gone.
    await Promise.race([exited, delay(5000)])
    await tail?.stop()
    const printed = streams.trim()
    return { log, checks, ...(exit ? { exit: printed ? `${exit}, after printing:\n${printed}` : exit } : {}) }
  } finally {
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
  }
}

/** Fails with every check that failed or never reported, every check plugin that did not load, and other problems. */
function assertChecks({ log, checks, exit }: Run, problems: string[] = []): void {
  const { loaded, expected, passed, failed } = readChecks(log)
  const silent = expected.filter(name => !passed.includes(name) && !failed.has(name))
  problems = [
    ...[...failed].map(([name, detail]) => `${name}: ${detail}`),
    ...silent.map(name => `${name}: no result`),
    ...checks.filter(file => !loaded.includes(file)).map(file => `${file}: did not load`),
    ...problems
  ]
  if (!expected.length || problems.length) {
    // With no checks run, the server stopped before plugins loaded, and the end of its log says why.
    const lines = log.split('\n')
    const shown = expected.length ? lines.filter(line => /error|fail|\[AMXX\]/i.test(line)) : lines
    const errors = shown.slice(-30).join('\n')
    const summary = [expected.length ? problems.join('\n') : 'no checks ran', ...(exit ? [exit] : [])].join('\n')
    assert.fail(`${summary}\n--- server log ---\n${errors}`)
  }
  assert.equal(passed.length, expected.length)
}

const skip = missing.length ? `needs ${missing.join(', ')}` : false

const only = readGroup(process.env.CHECK_GROUP)
/** A check of a group, which runs unless CHECK_GROUP names another. */
function check(group: CheckGroup, name: string, options: TestOptions, run: () => void | Promise<void>): void {
  if (!only || only === group) test(name, options, run)
}

check(
  'counterstrike',
  'AMX Mod X runtime checks pass in a headless server',
  { skip, timeout: TIMEOUT + 15_000 },
  async () => {
    // Every module in the bundle is loaded, so checks can use them. The required plugins run, and the optional ones the
    // checks test.
    const run = await runChecks(['ping_kicker'], CHECKS, addons => {
      // The advertisement plugin hangs a picture at the spots under the map's name (checks/check_advert.sma tests both).
      const config = path.join(addons, 'configs', 'nostalgia_advert.ini')
      const lines = fs.readFileSync(config, 'utf8').split('\n')
      const head = (
        lines.some(line => line.startsWith('['))
          ? lines.slice(
              0,
              lines.findIndex(line => line.startsWith('['))
            )
          : lines
      ).filter(Boolean)
      fs.writeFileSync(
        config,
        [...head, '[de_dust2]', '100 200 300 0 90 0 256 128', '-50 20 64.5 0 180 0 128 128 181', ''].join('\n')
      )
      const suffix = libraryNames()?.moduleSuffix ?? '_amxx.dylib'
      const modules = fs.readdirSync(BUNDLE).filter(file => file.endsWith(suffix))
      for (const file of modules) fs.copyFileSync(path.join(BUNDLE, file), path.join(addons, 'modules', file))
      fs.writeFileSync(
        path.join(addons, 'configs', 'modules.ini'),
        modules.map(file => file.slice(0, -suffix.length)).join('\n') + '\n'
      )
    })
    if (process.env.CHECK_LOG) fs.writeFileSync(process.env.CHECK_LOG, run.log)
    assertChecks(run)
    assert.match(run.log, /\[Nostalgia\] Map change plugin ready/)
  }
)

check(
  'counterstrike',
  'The advertisement editor places, moves, resizes, deletes and undoes spots in a headless server',
  { skip, timeout: TIMEOUT + 15_000 },
  async () => {
    // The editor is a development plugin: Nostalgia Server installs it only with this variable (src/main/advert.ts).
    const before = process.env.NOSTALGIA_ADVERT_EDITOR
    process.env.NOSTALGIA_ADVERT_EDITOR = '1'
    try {
      const run = await runChecks(
        [],
        CHECKS,
        addons => {
          // Two spots saved under [de_dust2], the map the checks run on.
          fs.writeFileSync(
            path.join(addons, 'data', 'nostalgia_advert_spots.ini'),
            '[de_dust2]\n100 200 300 0 90 0 256 128\n-50 20 64.5 0 180 0 128 128\n'
          )
          const suffix = libraryNames()?.moduleSuffix ?? '_amxx.dylib'
          const modules = fs.readdirSync(BUNDLE).filter(file => file.endsWith(suffix))
          for (const file of modules) fs.copyFileSync(path.join(BUNDLE, file), path.join(addons, 'modules', file))
          fs.writeFileSync(
            path.join(addons, 'configs', 'modules.ini'),
            modules.map(file => file.slice(0, -suffix.length)).join('\n') + '\n'
          )
        },
        {},
        editorCheck
      )
      if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.advert-editor`, run.log)
      assertChecks(run)
    } finally {
      if (before === undefined) delete process.env.NOSTALGIA_ADVERT_EDITOR
      else process.env.NOSTALGIA_ADVERT_EDITOR = before
    }
  }
)

check(
  'counterstrike',
  "Players on the server's own computer are admins in a headless server",
  { skip, timeout: TIMEOUT + 15_000 },
  async () => {
    const run = await runChecks([], CHECKS, () => {}, {}, localAdminCheck)
    if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.local-admin`, run.log)
    assertChecks(run)
  }
)

/** A game mode's run: its plugin errors in the log, and whether it reported ready. */
function modeProblems(log: string, name: string, ready: string): string[] {
  const errors = log.split('\n').filter(line => /Run time error|Unknown native|failed to load|bad load/i.test(line))
  return [
    ...errors.map(line => `server log: ${line.trim()}`),
    ...(log.includes(ready) ? [] : [`${name} did not report ready`])
  ]
}

// With either choice of rounds: all seven game modes, or infection alone.
for (const modes of ['all', 'infection']) {
  check(
    'counterstrike',
    `Zombie Plague runs and infects a player in a headless server, with ${modes} rounds`,
    { skip, timeout: TIMEOUT + 15_000 },
    async () => {
      // Nostalgia Server installs Zombie Plague with only the modules it needs.
      const run = await runChecks(['zombie_plague'], path.join(CHECKS, 'zombie_plague'), undefined, {
        zombie_plague: { modes }
      })
      if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.zombie-${modes}`, run.log)
      assertChecks(run, modeProblems(run.log, 'Zombie Plague', '[Nostalgia] Zombie Plague 5.0.8 ready'))
    }
  )
}

// Nostalgia Server's own game modes, each installed with only the modules it needs, against two fake clients.
for (const [name, plugin, folder] of [
  ['CSDM', 'nostalgia_csdm', 'csdm'],
  ['GunGame', 'nostalgia_gungame', 'gungame']
] as const) {
  check(
    'counterstrike',
    `${name} arms players, counts kills and brings them back in a headless server`,
    {
      skip,
      timeout: TIMEOUT + 15_000
    },
    async () => {
      const run = await runChecks([plugin], path.join(CHECKS, folder))
      if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.${folder}`, run.log)
      assertChecks(run, modeProblems(run.log, name, `[Nostalgia] ${name} ready`))
    }
  )
}

check(
  'counterstrike',
  "War3FT keeps saved XP in SQLite under Nostalgia Server's player keys in a headless server",
  { skip, timeout: TIMEOUT + 15_000 },
  async () => {
    // As Nostalgia Server installs War3FT when its host chooses saved XP: with the SQLite module.
    const run = await runChecks(['war3ft'], path.join(CHECKS, 'war3ft'), undefined, { war3ft: { xp: 'saved' } })
    if (process.env.CHECK_LOG) fs.writeFileSync(process.env.CHECK_LOG + '.war3ft', run.log)
    assertChecks(run, modeProblems(run.log, 'War3FT', '[WAR3FT] SQLite database connection successful'))
  }
)

// The warmup plugin, start to match, in Classic and beside War3FT; stopped from the console; and switched off in
// amxx.cfg. Each in a server of its own with the round at its shortest, a quarter minute.
for (const [name, plugins, folder, setup] of [
  ['runs a Classic warmup and then the match', [], 'warmup', undefined],
  ['ends a Classic warmup at once when it is switched off', [], 'warmup_stop', undefined],
  [
    'starts no warmup when it is switched off from the start',
    [],
    'warmup_off',
    (addons: string) => fs.appendFileSync(path.join(addons, 'configs', 'amxx.cfg'), 'nostalgia_warmup 0\n')
  ],
  ['runs a warmup beside War3FT and then restarts the round once', ['war3ft'], 'war3ft_warmup', undefined]
] as const) {
  check('rounds', `The warmup plugin ${name} in a headless server`, { skip, timeout: TIMEOUT + 15_000 }, async () => {
    const run = await runChecks([...plugins], path.join(CHECKS, folder), setup)
    if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.${folder}`, run.log)
    assertChecks(run)
  })
}

// The freeze before an automatic map change, in a server of its own each: with rounds (warmup off, so the first round
// is live) and in CSDM, which has none.
for (const [name, plugins, folder, setup] of [
  [
    'the next round',
    [],
    'mapchange',
    (addons: string) => fs.appendFileSync(path.join(addons, 'configs', 'amxx.cfg'), 'nostalgia_warmup 0\n')
  ],
  ['the last seconds of CSDM', ['nostalgia_csdm'], 'mapchange_csdm', undefined]
] as const) {
  check(
    'rounds',
    `The map change plugin freezes ${name} and then changes the map in a headless server`,
    { skip, timeout: TIMEOUT + 15_000 },
    async () => {
      const run = await runChecks([...plugins], path.join(CHECKS, folder), setup)
      if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.${folder}`, run.log)
      assertChecks(run)
    }
  )
}

check(
  'halflife',
  "AMX Mod X's hooks and natives reach Half-Life's own library in a headless server",
  { skip, timeout: TIMEOUT + 15_000 },
  async () => {
    const run = await runGame(
      'valve',
      root => planHldm({ ...hldmDefaults(), map: 'crossfire', slots: 4, port: PORT, folder: GAME }, root, BUNDLE),
      path.join(CHECKS, 'halflife')
    )
    if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.halflife`, run.log)
    assertChecks(run)
  }
)

check(
  'halflife',
  "Nostalgia Server's plugins run a Half-Life team match: admins, teams, a vote kick, the announcer and a new game",
  { skip, timeout: TIMEOUT + 15_000 },
  async () => {
    const made = hldmDefaults('hltdm')
    const amxx = { ...made.amxx, plugins: hldmCatalog.map(plugin => plugin.id) }
    const run = await runGame(
      'valve',
      root => planHldm({ ...made, amxx, map: 'crossfire', slots: 6, port: PORT, folder: GAME }, root, BUNDLE),
      path.join(CHECKS, 'halflife_plugins')
    )
    if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.halflife-plugins`, run.log)
    assertChecks(run, modeProblems(run.log, 'The admin plugin', '[Nostalgia] Admins ready'))
  }
)

check(
  'halflife',
  'Instagib runs on Half-Life: a clear map, one hit from the cannon, and a second between shots',
  { skip, timeout: TIMEOUT + 15_000 },
  async () => {
    const run = await runGame(
      'valve',
      root =>
        planHldm({ ...hldmDefaults('hlinstagib'), map: 'crossfire', slots: 4, port: PORT, folder: GAME }, root, BUNDLE),
      path.join(CHECKS, 'halflife_instagib')
    )
    if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.halflife-instagib`, run.log)
    assertChecks(run, modeProblems(run.log, 'Instagib', '[Nostalgia] Instagib ready'))
  }
)

check(
  'halflife',
  'Last Man Standing runs on Half-Life: rounds of one life, watching until the next, and radiation that ends a long one',
  { skip, timeout: TIMEOUT + 15_000 },
  async () => {
    const run = await runGame(
      'valve',
      root =>
        planHldm({ ...hldmDefaults('hllms'), map: 'crossfire', slots: 6, port: PORT, folder: GAME }, root, BUNDLE),
      path.join(CHECKS, 'halflife_lastman')
    )
    if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.halflife-lastman`, run.log)
    assertChecks(run, modeProblems(run.log, 'Last Man Standing', '[Nostalgia] Last Man Standing ready'))
  }
)

check(
  'halflife',
  'Capture the Flag runs on Half-Life: teams and their starts, a flag taken, lost, returned and captured, and the end',
  { skip, timeout: TIMEOUT + 15_000 },
  async () => {
    const run = await runGame(
      'valve',
      root =>
        planHldm({ ...hldmDefaults('hlctf'), map: 'boot_camp', slots: 6, port: PORT, folder: GAME }, root, BUNDLE),
      path.join(CHECKS, 'halflife_ctf')
    )
    if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.halflife-ctf`, run.log)
    assertChecks(run, modeProblems(run.log, 'Capture the Flag', '[Nostalgia] Capture the Flag ready'))
  }
)

const skipDod = skip || (hasDod(DOD) ? false : `Day of Defeat's files at ${DOD}`)

check(
  'dayofdefeat',
  "AMX Mod X's hooks and natives reach Day of Defeat's own library in a headless server",
  { skip: skipDod, timeout: TIMEOUT + 15_000 },
  async () => {
    const run = await runGame(
      'dod',
      root => planDod({ ...dodDefaults(), map: 'dod_anzio', slots: 4, port: PORT, folder: DOD }, root, BUNDLE),
      path.join(CHECKS, 'dayofdefeat')
    )
    if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.dayofdefeat`, run.log)
    assertChecks(run)
  }
)

check(
  'dayofdefeat',
  "Nostalgia Server's plugins run a Day of Defeat match: admins, teams, a vote kick, the announcer and a new game",
  { skip: skipDod, timeout: TIMEOUT + 15_000 },
  async () => {
    const made = dodDefaults()
    const amxx = { ...made.amxx, plugins: dodCatalog.map(plugin => plugin.id) }
    const run = await runGame(
      'dod',
      root => planDod({ ...made, amxx, map: 'dod_anzio', slots: 6, port: PORT, folder: DOD }, root, BUNDLE),
      path.join(CHECKS, 'dayofdefeat_plugins')
    )
    if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.dayofdefeat-plugins`, run.log)
    assertChecks(run, modeProblems(run.log, 'The admin plugin', '[Nostalgia] Admins ready'))
  }
)

// Day of Defeat's other modes, each on a server of its own that Nostalgia Server starts, with the rules it has there.
for (const [name, mode, folder, ready] of [
  ['Team Deathmatch', 'dodtdm', 'dayofdefeat_tdm', '[Nostalgia] Team Deathmatch ready'],
  ['Snipers Only', 'dodsnipers', 'dayofdefeat_snipers', ''],
  ['Realism', 'dodrealism', 'dayofdefeat_realism', '[Nostalgia] Realism ready']
] as const) {
  check('dayofdefeat', `${name} runs on Day of Defeat`, { skip: skipDod, timeout: TIMEOUT + 15_000 }, async () => {
    const made = dodDefaults(mode)
    const rules = { ...made.rules, kills: 3 }
    const map = process.env.DOD_MAP ?? 'dod_anzio'
    const run = await runGame(
      'dod',
      root => planDod({ ...made, rules, map, slots: 4, port: PORT, folder: DOD }, root, BUNDLE),
      path.join(CHECKS, folder)
    )
    if (process.env.CHECK_LOG) fs.writeFileSync(`${process.env.CHECK_LOG}.${folder.replace('_', '-')}`, run.log)
    assertChecks(run, modeProblems(run.log, name, ready))
  })
}

/** One of a Pawn source's number arrays, `new name[11] = {0,150,…}`, as numbers. */
export function pawnArray(source: string, name: string): number[] {
  const found = new RegExp(String.raw`\b${name}\[\d*\]\s*=\s*\{([^}]*)\}`).exec(source)
  if (!found) throw Error(`No array ${name} in the source.`)
  return (found[1] ?? '').split(',').map(Number)
}

// The Plugins tab draws War3FT's climbs from a copy of its XP tables (src/games/cs16/war3.ts). They must be the ones in the
// source the bundle was built from. Needs only the bundle, not a server.
const sources = path.join(BUNDLE, 'source', 'native-sources.tar.gz')
check(
  'counterstrike',
  "War3FT's XP tables are the ones in the source the bundle was built from",
  { skip: fs.existsSync(sources) ? false : 'the AMX Mod X bundle (npm run build:amxx)' },
  () => {
    const header = execFileSync('tar', ['-xzOf', sources, 'war3ft/war3ft/XP.h'], { encoding: 'utf8' })
    assert.deepEqual(quickXp, {
      needs: pawnArray(header, 'iXPLevelShortTerm'),
      gives: pawnArray(header, 'iXPGivenShortTerm')
    })
    assert.deepEqual(savedXp, { needs: pawnArray(header, 'iXPLevelSaved'), gives: pawnArray(header, 'iXPGivenSaved') })
  }
)
