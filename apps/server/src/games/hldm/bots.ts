// jk_botti's bots on a Half-Life Deathmatch server: installing them from the bundle, their configuration, and the
// console lines that change a running server's. native/jk_botti.py builds them.
import fs from 'node:fs'
import path from 'node:path'
import { type Addons, inBundle } from '../goldsrc/amxx.ts'
import { fillLimit, names, skills } from '../goldsrc/bots.ts'
import { library, libraryNames, metamodPlatform } from '../goldsrc/libraries.ts'
import type { BotSettings } from '../goldsrc/settings.ts'
import { BUNDLE_FOLDER } from './library.ts'
import { ALL_MAPS, ANNIVERSARY_MAPS } from './maps.ts'

/** Their folder under valve/addons, and in the bundle beside the game's library. */
const FOLDER = 'jk_botti'
const WAYPOINTS = `${FOLDER}/waypoints`
const LIBRARY = 'jk_botti_mm'

/** Whether this bundle has the bots. */
export const botsAvailable = (bundle: string | null): bundle is string =>
  !!libraryNames() &&
  inBundle(bundle, [`${BUNDLE_FOLDER}/${library(LIBRARY)}`, `${BUNDLE_FOLDER}/${WAYPOINTS}/crossfire.wpt`])

/** What of the settings the bots are told, one "name value" line each. */
export function botLines(bots: BotSettings, slots: number): string[] {
  return [
    // People count too: bots make up the rest. Unlike YaPB, jk_botti would fill the last slot as well.
    `max_bots ${bots.enabled ? Math.min(bots.fill, fillLimit(slots)) : 0}`,
    // Theirs run the other way, from 5 to 1, the best.
    `botskill ${skills.length - bots.skill}`,
    `bot_join_after_player ${bots.playWhenEmpty ? 0 : 1}`
  ]
}

/** The same for the console of a running server. Bots already playing keep their skill. */
export const botCommands = (bots: BotSettings, slots: number): string[] =>
  botLines(bots, slots).map(line => `jk_botti ${line}`)

/**
 * The bots' configuration, which they read as each map starts. `learn` has them note where people walk and what lies
 * where, for a map they don't know.
 */
export const botConfig = (bots: BotSettings, slots: number, learn: boolean): string =>
  [
    '# Written by Nostalgia Server. Change bots in its Bots section.',
    // They come only once both are set.
    'min_bots 0',
    ...botLines(bots, slots),
    `autowaypoint ${learn ? 1 : 0}`,
    // On a team server they join the smaller team.
    'team_balancetype 1',
    // They play, and leave the chat and the walls to people.
    ...['chat', 'taunt', 'whine', 'endgame', 'logo'].map(kind => `bot_${kind}_percent 0`),
    ''
  ].join('\n')

/** Writes the configuration: one for the maps the bots know, and one for each map they learn. */
export function writeBotConfig(root: string, bots: BotSettings, slots: number): void {
  const folder = path.join(root, 'valve/addons', FOLDER)
  fs.writeFileSync(path.join(folder, 'jk_botti.cfg'), botConfig(bots, slots, false))
  const learned = botConfig(bots, slots, true)
  for (const map of ANNIVERSARY_MAPS) fs.writeFileSync(path.join(folder, `jk_botti_${map}.cfg`), learned)
}

export const botsPrepared = (root: string): boolean => fs.existsSync(path.join(root, 'valve/addons', FOLDER))

/**
 * Installs the bots for Metamod to load, on whether or not any play, so they can be turned on while the server runs.
 * Returns whether they are there. The ways round a map they learned on this server stay.
 */
export function prepareBots(root: string, bundle: string, addons: Addons, bots: BotSettings, slots: number): boolean {
  if (!botsAvailable(bundle)) {
    if (bots.enabled) throw Error("This build of Nostalgia Server lacks Half-Life's bots. Turn bots off.")
    return false
  }
  for (const folder of [`${FOLDER}/dlls`, WAYPOINTS])
    fs.mkdirSync(path.join(addons.folder, folder), { recursive: true })
  addons.copy(`${BUNDLE_FOLDER}/${library(LIBRARY)}`, `${FOLDER}/dlls`)
  for (const map of ALL_MAPS) {
    const file = `${BUNDLE_FOLDER}/${WAYPOINTS}/${map}.wpt`
    if (inBundle(bundle, [file])) addons.copy(file, WAYPOINTS)
  }
  addons.write(`${FOLDER}/jk_botti_names.txt`, names.join('\n'))
  writeBotConfig(root, bots, slots)
  const plugin = `${metamodPlatform()} addons/${FOLDER}/dlls/${library(LIBRARY)}\n`
  fs.appendFileSync(path.join(addons.folder, 'metamod/plugins.ini'), plugin)
  return true
}
