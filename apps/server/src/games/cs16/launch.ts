import fs from 'node:fs'
import path from 'node:path'
import type { Cs16Settings as Settings } from './settings.ts'
import type { Launch } from '../driver.ts'
import type { AdvertStore } from '../../main/advert-store.ts'
import { prepare, writeAmxxConfig } from './amxx.ts'
import { isFile } from '../goldsrc/game-folder.ts'
import { prepareLocalAdmin } from '../goldsrc/local-host.ts'
import { botsPrepared, botsReady, prepareBots, writeBotConfig } from './bots.ts'
import { validate } from './config.ts'
import { gameFiles } from './game-folder.ts'
import { extraMaps, installGraphs, packMap, placePack, removePack, runnable } from './map-pack.ts'
import { ruleCvars } from './rules.ts'
import { build, installed } from '../../main/runtime.ts'
import { commonConfig, engineProcess, serverArgs, writeJoinPassword } from '../goldsrc/launch.ts'
import { inPack, mapsFor } from './maps.ts'
import { placeTd } from './placeTd.ts'
import { botsOf, hasBots, modeOf } from './modes.ts'

/** Checks the game data is in `folder`, and `map` there or, for a map of Nostalgia's map pack, in `pack`. */
export function checkData(folder: string, map: string, pack: string | null = null): void {
  if (!folder) throw Error('Choose the folder with the game files first, under Game files.')
  const own = inPack(map) ? [] : ['cstrike/maps/' + map + '.bsp']
  for (const required of [...gameFiles, ...own]) {
    if (!isFile(path.join(folder, required))) {
      throw Error(`Missing ${required}. Choose the parent folder of valve and cstrike.`)
    }
  }
  if (inPack(map) && !packMap(pack, map)) throw Error(`${map} is in Nostalgia's map pack, which this build lacks.`)
}

export function writeConfig(
  root: string,
  { name, rules, listed, joinPassword }: Pick<Settings, 'name' | 'rules' | 'listed' | 'joinPassword'>
): void {
  writeJoinPassword(path.join(root, 'cstrike'), joinPassword)
  // Xash executes server.cfg after command-line cvars. Shadow the stock file
  // in our writable overlay so a map change also keeps these settings.
  fs.writeFileSync(
    path.join(root, 'cstrike', 'server.cfg'),
    [...commonConfig({ name, listed }), 'mp_timelimit 0', ...ruleCvars(rules), ''].join('\n')
  )
}

/** Rewrites the files a running server reads again on each new map, after a save. */
export function refreshConfig(root: string, settings: Settings): void {
  writeConfig(root, settings)
  if (settings.amxx.enabled) writeAmxxConfig(root, settings.rules, settings.amxx, settings.localAdmin)
  if (botsPrepared(root)) writeBotConfig(root, botsOf(settings))
}

export function checkMaps({ folder, map, rotate, pool }: Settings, pack: string | null = null): void {
  checkData(folder, map, pack)
  if (rotate) for (const entry of pool) checkData(folder, entry.map, pack)
}

/**
 * Validates settings, prepares the engine folder and returns the command that starts the server. `pack` is Nostalgia's
 * map pack, where this build has it.
 */
export function plan(
  data: unknown,
  root: string,
  bundle: string | null = null,
  pack: string | null = null,
  pictures: AdvertStore | null = null
): Launch {
  const settings = validate((data ?? {}) as Record<string, unknown>, pack)
  checkMaps(settings, pack)
  if (!build || !installed(root)) throw Error('Install the engine first, under Game files.')
  removePack(root)
  writeConfig(root, settings)
  // The admin plugin offers the maps this mode does; it leaves out any the server lacks.
  const metamod = prepare(
    root,
    bundle,
    settings.amxx,
    settings.rules,
    runnable(mapsFor(modeOf(settings), extraMaps(pack)), pack),
    undefined,
    pictures,
    settings.localAdmin
  )
  prepareLocalAdmin(root, 'cstrike', metamod.length > 0 && settings.localAdmin)
  // A mode without bots doesn't load YaPB either: it would study each map for them, and look for graphs online.
  const bots = hasBots(settings) ? prepareBots(root, settings, metamod.length > 0, bundle) : []
  // YaPB looks for a map's graph in its own folder before its database, which an offline server can't reach.
  const ready = hasBots(settings) && botsReady(root, bundle)
  if (ready) installGraphs(root, pack)
  placeTd(root, settings, bundle)
  placePack(root, pack)
  const args = [...metamod, ...bots, ...serverArgs(settings, 'cstrike')]
  const { file, env, console } = engineProcess(root)
  // The Windows bundle has the libraries' debug symbols. The engine's crash handler finds them on this path, so a crash
  // report names the function and line.
  const symbols = bundle && path.join(bundle, 'symbols')
  if (symbols && fs.existsSync(symbols)) {
    env._NT_SYMBOL_PATH = [symbols, env._NT_SYMBOL_PATH].filter(Boolean).join(';')
  }
  return { file, args, options: { cwd: root, env }, bots: ready, console }
}
