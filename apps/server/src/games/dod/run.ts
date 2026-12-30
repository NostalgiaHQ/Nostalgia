// What Day of Defeat does for a server while it runs: what every game does whose matches end at limits
// (goldsrc/match-run.ts), with its plugins, its maps and its rules.
import type { GameRun } from '../driver.ts'
import { type MatchNotes, matchRun } from '../goldsrc/match-run.ts'
import { botCommands } from './bots.ts'
import { checkData } from './game-folder.ts'
import { ALL_MAPS } from './maps.ts'
import { ruleCvars } from './options.ts'
import type { DodSettings } from './settings.ts'

export type DodNotes = MatchNotes
export type DodRun = GameRun<DodSettings, DodNotes>

export const { begin, heard, configure, changeMap, commands, mapChanged, online, rotate } = matchRun<DodSettings>({
  mod: 'dod',
  ready: new Map([
    ['[Nostalgia] Ultimate Sounds 1.7 ready', 'ultimate_sounds'],
    ['[Nostalgia] Admins ready', 'nostalgia_admin'],
    ['[Nostalgia] Welcome plugin ready', 'welcome'],
    ['[Nostalgia] High ping kicker ready', 'ping_kicker']
  ]),
  allMaps: ALL_MAPS,
  maps: () => ALL_MAPS,
  checkData,
  modePlugin: () => undefined,
  live: ({ rules, bots }, { slots }, botsLoaded) => [
    ...ruleCvars(rules),
    ...(botsLoaded ? botCommands(bots, slots) : [])
  ]
})
