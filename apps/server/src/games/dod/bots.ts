// YaPB's bots on a Day of Defeat server: whamemer's version for the game (native/yapb.py), with the ways round every
// official map. Installing them from the bundle, their configuration, and the console lines that change a running
// server's. Counter-Strike has a YaPB of its own, which comes with its engine (cs16/bots.ts).
import fs from 'node:fs'
import path from 'node:path'
import { type BotSettings, fillLimit, names } from '../bots.ts'
import { type Addons, inBundle } from '../goldsrc/amxx.ts'
import { library, libraryNames, metamodPlatform } from '../goldsrc/libraries.ts'
import { BUNDLE_FOLDER } from './library.ts'

/** Their folder under dod/addons. In the bundle it holds all but the library, which is beside it. */
const FOLDER = 'yapb'
const FILES = `${BUNDLE_FOLDER}/${FOLDER}`

/** Whether this bundle has the bots. */
export const botsAvailable = (bundle: string | null): bundle is string =>
  !!libraryNames() &&
  inBundle(bundle, [
    `${BUNDLE_FOLDER}/${library('yapb')}`,
    `${FILES}/conf/gamedef.cfg`,
    `${FILES}/conf/difficulty.cfg`,
    `${FILES}/data/graph/dod_anzio.graph`
  ])

/** The bots' console variables for these settings, one "name value" line each: for yapb.cfg and a running server. */
export const botCommands = (bots: BotSettings, slots: number): string[] => [
  // People count too: bots make up the rest.
  `yb_quota ${bots.enabled ? Math.min(bots.fill, fillLimit(slots)) : 0}`,
  `yb_difficulty ${bots.skill}`,
  `yb_join_after_player ${bots.playWhenEmpty ? 0 : 1}`
]

/** yapb.cfg, which the bots read as they load and, but for the quota, on every map. */
export const botConfig = (bots: BotSettings, slots: number): string =>
  [
    '// Written by Nostalgia Server. Change bots in its Bots section.',
    'yb_quota_mode fill',
    ...botCommands(bots, slots),
    // They play, and leave the chat to people.
    'yb_chat 0',
    // Nothing is downloaded or uploaded, and the console has no reports of what they do.
    'yb_graph_url ""',
    'yb_graph_url_upload ""',
    'yb_dod_report_interval 0',
    ''
  ].join('\n')

/** custom.cfg: what only changes as they load. */
const CUSTOM = `// Written by Nostalgia Server.
Connectivity {
  // They look for a network as they load, by default at google.com. They need none here, so they ask this computer.
  CheckConnectivityHost = 127.0.0.1:9
}
`

/** Without a file of things to say they complain on every map. They say nothing (yb_chat), so it has none. */
const CHAT = '// Written by Nostalgia Server: the bots leave the chat to people.'

const conf = (root: string): string => path.join(root, 'dod/addons', FOLDER, 'conf')

/** Rewrites yapb.cfg, so a running server's next map keeps the bot settings just saved. */
export const writeBotConfig = (root: string, bots: BotSettings, slots: number): void =>
  fs.writeFileSync(path.join(conf(root), 'yapb.cfg'), botConfig(bots, slots))

export const botsPrepared = (root: string): boolean => fs.existsSync(conf(root))

/**
 * Installs the bots for Metamod to load, on whether or not any play, so they can be turned on while the server runs.
 * Returns whether they are there. What they learned on this server's maps stays.
 */
export function prepareBots(root: string, bundle: string, addons: Addons, bots: BotSettings, slots: number): boolean {
  if (!botsAvailable(bundle)) {
    if (bots.enabled) throw Error("This build of Nostalgia Server lacks Day of Defeat's bots. Turn bots off.")
    return false
  }
  fs.cpSync(path.join(bundle, FILES), path.join(addons.folder, FOLDER), { recursive: true })
  fs.mkdirSync(path.join(addons.folder, FOLDER, 'bin'), { recursive: true })
  addons.copy(`${BUNDLE_FOLDER}/${library('yapb')}`, `${FOLDER}/bin`)
  addons.write(`${FOLDER}/conf/names.cfg`, ['raw Names {', ...names.map(name => '  ' + name), '}'].join('\n'))
  addons.write(`${FOLDER}/conf/custom.cfg`, CUSTOM)
  fs.mkdirSync(path.join(conf(root), 'lang'), { recursive: true })
  addons.write(`${FOLDER}/conf/lang/en_chat_dod.cfg`, CHAT)
  writeBotConfig(root, bots, slots)
  const plugin = `${metamodPlatform()} addons/${FOLDER}/bin/${library('yapb')}\n`
  fs.appendFileSync(path.join(addons.folder, 'metamod/plugins.ini'), plugin)
  return true
}
