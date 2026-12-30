// How a Half-Life Deathmatch server starts: the check of its files, server.cfg, the map cycle and the command line.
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
import { installLibrary } from './library.ts'
import { ALL_MAPS } from './maps.ts'
import { type HldmMode, TEAM_IDS, TEAMPLAY } from './modes.ts'
import { ruleCvars } from './options.ts'
import type { HldmSettings } from './settings.ts'

export function checkMaps({ folder, map, rotate, pool }: HldmSettings): void {
  checkData(folder, map)
  if (rotate) for (const entry of pool) checkData(folder, entry.map)
}

/** The teams a match has. Without them the game's own list stays, which only a mode with teams reads. */
const teamList = (mode: HldmMode): string => `mp_teamlist "${(TEAM_IDS[mode] ?? TEAM_IDS.hltdm ?? []).join(';')}"`

/**
 * Writes server.cfg, which the engine reads as each map starts, and game.cfg, which the game itself reads just before:
 * it makes its teams from the list there is by then.
 */
export function writeConfig(root: string, settings: HldmSettings): void {
  const { mode, rules, joinPassword } = settings
  writeJoinPassword(path.join(root, 'valve'), joinPassword)
  fs.writeFileSync(
    path.join(root, 'valve', 'server.cfg'),
    [
      ...commonConfig(settings),
      `mp_teamplay ${TEAMPLAY[mode]}`,
      teamList(mode),
      'allow_spectators 1',
      ...ruleCvars(rules, mode),
      ''
    ].join('\n')
  )
  fs.writeFileSync(path.join(root, 'valve', 'game.cfg'), teamList(mode) + '\n')
}

/** Rewrites the files a running server reads again on each new map, after a save. */
export function refreshConfig(root: string, settings: HldmSettings): void {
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
  fs.mkdirSync(path.join(root, 'valve'), { recursive: true })
  installLibrary(root, bundle)
  writeConfig(root, settings)
  writeCycles(root, 'valve', ALL_MAPS)
  // The game picks its rules, with teams or without, before the first map's server.cfg is read.
  const args = ['+mp_teamplay', String(TEAMPLAY[settings.mode])]
  const metamod = prepare(root, bundle, settings, mapsIn(settings.folder, settings.mode), pictures)
  prepareLocalAdmin(root, 'valve', metamod.args.length > 0 && settings.localAdmin)
  const { file, env, console } = engineProcess(root)
  return {
    file,
    args: [...metamod.args, ...args, ...serverArgs(settings, 'valve')],
    options: { cwd: root, env },
    bots: metamod.bots,
    console
  }
}
