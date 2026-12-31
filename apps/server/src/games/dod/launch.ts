// How a Day of Defeat server starts: the check of its files, server.cfg, the map cycle and the command line.
import fs from 'node:fs'
import path from 'node:path'
import type { AdvertStore } from '../../main/advert-store.ts'
import { installed } from '../../main/runtime.ts'
import type { Launch } from '../driver.ts'
import { commonConfig, engineProcess, serverArgs, writeJoinPassword } from '../goldsrc/launch.ts'
import { prepareLocalAdmin } from '../goldsrc/local-host.ts'
import { writeCycles } from '../goldsrc/map-cycle.ts'
import { prepare, writeAmxxConfig } from './amxx.ts'
import { botsPrepared, writeBotConfig } from './bots.ts'
import { validate } from './config.ts'
import { checkData, mapsIn } from './game-folder.ts'
import { library } from './library.ts'
import { ALL_MAPS } from './maps.ts'
import { ruleCvars } from './options.ts'
import type { DodSettings } from './settings.ts'

export function checkMaps({ folder, map, rotate, pool }: DodSettings): void {
  checkData(folder, map)
  if (rotate) for (const entry of pool) checkData(folder, entry.map)
}

/**
 * Writes server.cfg, which the engine reads as each map starts. The game then reads Valve's own <map>.cfg from the
 * game's files: it holds only what the map itself needs, the classes it allows and whether rocket launchers lie on it.
 */
export function writeConfig(root: string, settings: DodSettings): void {
  const folder = path.join(root, 'dod')
  writeJoinPassword(folder, settings.joinPassword)
  const lines = [...commonConfig(settings), 'mp_allowspectators 1', ...ruleCvars(settings.rules, settings.mode), '']
  fs.writeFileSync(path.join(folder, 'server.cfg'), lines.join('\n'))
}

/** Rewrites the files a running server reads again on each new map, after a save. */
export function refreshConfig(root: string, settings: DodSettings): void {
  writeConfig(root, settings)
  if (settings.amxx.enabled) writeAmxxConfig(root, settings)
  if (botsPrepared(root)) writeBotConfig(root, settings.bots, settings.slots)
}

/** Checks the settings, prepares the engine folder and returns the command that starts the server. */
export function plan(
  data: unknown,
  root: string,
  bundle: string | null = null,
  pictures: AdvertStore | null = null
): Launch {
  const settings = validate((data ?? {}) as Record<string, unknown>)
  checkMaps(settings)
  if (!installed(root)) throw Error('Install the engine first, under Game files.')
  fs.mkdirSync(path.join(root, 'dod'), { recursive: true })
  library.install(root, bundle)
  writeConfig(root, settings)
  writeCycles(root, 'dod', ALL_MAPS)
  const metamod = prepare(root, bundle, settings, mapsIn(settings.folder), pictures)
  prepareLocalAdmin(root, 'dod', metamod.args.length > 0 && settings.localAdmin)
  const { file, env, console } = engineProcess(root)
  return {
    file,
    args: [...metamod.args, ...serverArgs(settings, 'dod')],
    options: { cwd: root, env },
    bots: metamod.bots,
    console
  }
}
