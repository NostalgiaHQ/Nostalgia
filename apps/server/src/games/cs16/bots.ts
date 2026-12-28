// YaPB bots on the server: checking their settings, writing YaPB's configuration and loading it with the game.
import fs from 'node:fs'
import path from 'node:path'
import tls from 'node:tls'
import type { Bots, Cs16Settings as Settings } from './settings.ts'
import { managedAddons } from '../goldsrc/addons.ts'
import { names, validateBots as validateCommon } from '../goldsrc/bots.ts'
import { metamodPlatform } from '../goldsrc/libraries.ts'
import { botPath, botsInstalled } from '../../main/runtime.ts'

const teams = ['any', 'T', 'CT'] as const

/**
 * Checks bot settings from disk or IPC (untrusted) and returns a clean copy: those every game's bots have, and the team.
 * An older profile's "wait for a person" becomes its opposite, playing on an empty server.
 */
export function validateBots(input: unknown, slots: number): Bots {
  if (typeof input !== 'object' || input === null) return { ...validateCommon(input, slots), team: 'any' }
  const { waitForPlayer, ...given } = input as Partial<Record<keyof Bots | 'waitForPlayer', unknown>>
  if (waitForPlayer !== undefined && typeof waitForPlayer !== 'boolean') throw Error('Invalid bot settings.')
  const playWhenEmpty = given.playWhenEmpty ?? (waitForPlayer === undefined ? undefined : !waitForPlayer)
  const bots = validateCommon(Array.isArray(input) ? input : { ...given, playWhenEmpty }, slots)
  const team = given.team ?? 'any'
  if (!teams.includes(team as Bots['team'])) throw Error('Invalid bot team.')
  return { ...bots, team: team as Bots['team'] }
}

/** YaPB's console variables for these settings, one "name value" line each, for yapb.cfg or the live console. */
export function botCvars(bots: Bots): string[] {
  return [
    // In fill mode the quota counts people too: bots make up the rest.
    'yb_quota ' + (bots.enabled ? bots.fill : 0),
    'yb_difficulty ' + bots.skill,
    // Off, YaPB keeps its bots out of an empty server and kicks them when the last person leaves.
    'yb_join_after_player ' + (bots.playWhenEmpty ? '0' : '1'),
    'yb_join_team ' + bots.team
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

/** Rewrites yapb.cfg, so a running server's next map keeps the bot settings just saved. */
export function writeBotConfig(root: string, bots: Bots): void {
  fs.writeFileSync(conf(root, 'yapb.cfg'), yapbConfig(bots))
}

/**
 * Sets YaPB up in the engine folder and returns the launch arguments it needs. YaPB loads whenever it is installed,
 * so bots can be turned on while the server runs. With Metamod (AMX Mod X servers) it is a Metamod plugin; without, the
 * engine loads it as the game library and it loads the game.
 */
export function prepareBots(root: string, { bots }: Pick<Settings, 'bots'>, metamod: boolean): string[] {
  if (!botPath || !botsInstalled(root)) {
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
  if (!metamod) return ['-dll', botPath]
  fs.appendFileSync(path.join(root, 'cstrike', 'addons', 'metamod', 'plugins.ini'), `${metamodPlatform()} ${botPath}\n`)
  return []
}
