// What Half-Life Deathmatch does for a server while it runs: what every game does whose matches end at limits
// (goldsrc/match-run.ts), with its plugins, its maps and its rules.
import type { GameRun } from '../driver.ts'
import { type MatchNotes, matchRun } from '../goldsrc/match-run.ts'
import { botCommands } from './bots.ts'
import { checkData } from './game-folder.ts'
import { ALL_MAPS, mapsFor } from './maps.ts'
import { MODE_PLUGINS } from './modes.ts'
import { pluginCvars, ruleCvars } from './options.ts'
import type { HldmSettings } from './settings.ts'

export type HldmNotes = MatchNotes
export type HldmRun = GameRun<HldmSettings, HldmNotes>

export const { begin, heard, configure, changeMap, commands, mapChanged, online, rotate } = matchRun<HldmSettings>({
  mod: 'valve',
  ready: new Map([
    ['[Nostalgia] Ultimate Sounds 1.7 ready', 'ultimate_sounds'],
    ['[Nostalgia] Admins ready', 'nostalgia_admin'],
    ['[Nostalgia] Welcome plugin ready', 'welcome'],
    ['[Nostalgia] High ping kicker ready', 'ping_kicker'],
    ['[Nostalgia] Instagib ready', 'nostalgia_instagib'],
    ['[Nostalgia] Last Man Standing ready', 'nostalgia_lastman'],
    ['[Nostalgia] Capture the Flag ready', 'nostalgia_ctf']
  ]),
  allMaps: ALL_MAPS,
  maps: settings => mapsFor(settings.mode),
  checkData,
  modePlugin: settings => MODE_PLUGINS[settings.mode],
  live: ({ rules, bots }, { mode, slots }, botsLoaded) => [
    ...ruleCvars(rules, mode),
    ...pluginCvars(rules, mode),
    ...(botsLoaded ? botCommands(bots, slots) : [])
  ]
})
