// YaPB bots on the server: checking their settings, writing YaPB's configuration and loading it with the game. They are
// our own version of YaPB (native/yapb.py), or where a build lacks it, the one that comes with the engine.
import fs from 'node:fs'
import path from 'node:path'
import tls from 'node:tls'
import type { Bots, Cs16Settings as Settings } from './settings.ts'
import { managedAddons } from '../goldsrc/addons.ts'
import { inBundle } from '../goldsrc/amxx.ts'
import { names, validateBots as validateCommon } from '../bots.ts'
import { spraySprites } from './bot-sprays.ts'
import { defaultBots } from './options.ts'
import { library, libraryNames, metamodPlatform } from '../goldsrc/libraries.ts'
import { botPath, botsInstalled } from '../../main/runtime.ts'

const teams = ['any', 'T', 'CT'] as const

/**
 * Checks bot settings from disk or IPC (untrusted) and returns a clean copy: those every game's bots have, the team, and
 * whether they spray.
 * An older profile's "wait for a person" becomes its opposite, playing on an empty server.
 */
export function validateBots(input: unknown, slots: number): Bots {
  if (typeof input !== 'object' || input === null) return { ...defaultBots(), ...validateCommon(input, slots) }
  const { waitForPlayer, ...given } = input as Partial<Record<keyof Bots | 'waitForPlayer', unknown>>
  if (waitForPlayer !== undefined && typeof waitForPlayer !== 'boolean') throw Error('Invalid bot settings.')
  const playWhenEmpty = given.playWhenEmpty ?? (waitForPlayer === undefined ? undefined : !waitForPlayer)
  const bots = validateCommon(Array.isArray(input) ? input : { ...given, playWhenEmpty }, slots)
  const team = given.team ?? 'any'
  if (!teams.includes(team as Bots['team'])) throw Error('Invalid bot team.')
  const spray = given.spray ?? defaultBots().spray
  if (typeof spray !== 'boolean') throw Error('Invalid bot settings.')
  return { ...bots, team: team as Bots['team'], spray }
}

const SPRAY_CHANCE = 30

/** YaPB's console variables for these settings, one "name value" line each, for yapb.cfg or the live console. */
export function botCvars(bots: Bots): string[] {
  return [
    // In fill mode the quota counts people too: bots make up the rest.
    'yb_quota ' + (bots.enabled ? bots.fill : 0),
    'yb_difficulty ' + bots.skill,
    // Off, YaPB keeps its bots out of an empty server and kicks them when the last person leaves.
    'yb_join_after_player ' + (bots.playWhenEmpty ? '0' : '1'),
    'yb_join_team ' + bots.team,
    // The chance in a hundred that a bot sprays where it could: YaPB's own, or never.
    'yb_spraypaints ' + (bots.spray ? SPRAY_CHANCE : 0)
  ]
}

/** yapb.cfg, which YaPB runs when it loads and, but for the quota, on every map. */
export function yapbConfig(bots: Bots): string {
  return [
    '// Written by Nostalgia Server. Change bots in its Bots section.',
    'yb_quota_mode fill',
    ...botCvars(bots),
    // Counter-Strike 1.6 has none of Condition Zero's bot voice lines, so bots use the radio.
    'yb_radio_mode 1',
    // Each map's graph (where bots can walk) comes from YaPB's database on GitHub. Nothing is uploaded.
    'yb_graph_url @github',
    'yb_graph_url_upload ""',
    'yb_graph_auto_collect_db 0',
    ''
  ].join('\n')
}

/** custom.cfg: YaPB settings that only change when it loads. */
const custom = `// Written by Nostalgia Server.
Connectivity {
  // YaPB checks it can reach the network before downloading graphs. Ask the graph host, not a third party.
  CheckConnectivityHost = raw.githubusercontent.com:443
}
Mods {
  // Zombie Plague 5.0 names its delay zp_gamemode_delay; earlier releases, zp_delay and zp_on.
  ZMDetectCvar = zp_gamemode_delay,zp_delay,zp_on
  ZMDelayCvar = zp_gamemode_delay
  ZMInfectedTeam = T
}
`

const conf = (root: string, file: string) => path.join(root, 'cstrike', 'addons', 'yapb', 'conf', file)

/** The bundle's folder for our bots: the library, and the settings that belong to it in yapb/. */
const FOLDER = 'counterstrike'
const SETTINGS = ['difficulty.cfg', 'gamedef.cfg', 'weapon.cfg']

/** Whether this bundle has our own bots. */
export const ownBots = (bundle: string | null): bundle is string =>
  !!libraryNames() &&
  inBundle(bundle, [`${FOLDER}/${library('yapb')}`, ...SETTINGS.map(file => `${FOLDER}/yapb/conf/${file}`)])

/** Whether a server has bots: ours, or those that came with its engine. */
export const botsReady = (root: string, bundle: string | null): boolean => ownBots(bundle) || botsInstalled(root)

/**
 * Puts the pictures our bots spray beside the game's sprites, where players' games get them. Without them (another
 * build's bots) the bots spray the game's own decals.
 */
function placeSprays(root: string, bundle: string | null): void {
  for (const sprite of spraySprites) {
    const target = path.join(root, 'cstrike', sprite)
    const source = ownBots(bundle) && path.join(bundle, FOLDER, sprite)
    if (source && fs.existsSync(source)) {
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.copyFileSync(source, target)
    } else fs.rmSync(target, { force: true })
  }
}

/**
 * Puts our bots into the engine folder and returns their library's path there, or the engine's own YaPB where this
 * build has none of ours. Its settings mean other things than ours, so ours go with it.
 */
function placeBots(root: string, bundle: string | null): string | undefined {
  placeSprays(root, bundle)
  if (!ownBots(bundle)) {
    for (const file of SETTINGS) fs.rmSync(conf(root, file), { force: true })
    return botPath
  }
  const placed = `addons/yapb/bin/${library('yapb')}`
  const target = path.join(root, 'cstrike', placed)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  // Removed first: writing over a signed library that has run makes macOS kill the next server that loads it.
  fs.rmSync(target, { force: true })
  fs.copyFileSync(path.join(bundle, FOLDER, library('yapb')), target)
  for (const file of SETTINGS) fs.copyFileSync(path.join(bundle, FOLDER, 'yapb/conf', file), conf(root, file))
  return placed
}

/** Whether a launch has set bots up in this engine folder. */
export const botsPrepared = (root: string): boolean => fs.existsSync(conf(root, 'yapb.cfg'))

/** Rewrites yapb.cfg, so a running server's next map keeps the bot settings just saved. */
export function writeBotConfig(root: string, bots: Bots): void {
  fs.writeFileSync(conf(root, 'yapb.cfg'), yapbConfig(bots))
}

/**
 * Sets YaPB up in the engine folder and returns the launch arguments it needs. YaPB loads whenever it is installed,
 * so bots can be turned on while the server runs. With Metamod (AMX Mod X servers) it is a Metamod plugin; without, the
 * engine loads it as the game library and it loads the game.
 */
export function prepareBots(
  root: string,
  { bots }: Pick<Settings, 'bots'>,
  metamod: boolean,
  bundle: string | null = null
): string[] {
  if (!botsReady(root, bundle)) {
    if (bots.enabled) throw Error('Bots need YaPB. Download it under Bots, or turn bots off.')
    return []
  }
  managedAddons(root, 'cstrike')
  fs.mkdirSync(conf(root, 'extra'), { recursive: true })
  writeBotConfig(root, bots)
  fs.writeFileSync(conf(root, 'custom.cfg'), custom)
  fs.writeFileSync(conf(root, 'names.cfg'), ['raw Names {', ...names.map(name => '  ' + name), '}', ''].join('\n'))
  // YaPB verifies its HTTPS downloads with this bundle; without one it would not verify them at all.
  fs.writeFileSync(conf(root, 'extra/cacert.pem'), tls.rootCertificates.join('\n') + '\n')
  const bot = placeBots(root, bundle)
  if (!bot) return []
  if (!metamod) return ['-dll', bot]
  fs.appendFileSync(path.join(root, 'cstrike', 'addons', 'metamod', 'plugins.ini'), `${metamodPlatform()} ${bot}\n`)
  return []
}
