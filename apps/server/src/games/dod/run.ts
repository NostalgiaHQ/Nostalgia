// What Day of Defeat does for a server while it runs: what every game does whose matches end at limits
// (goldsrc/match-run.ts), with its maps and its rules.
import type { GameRun } from '../driver.ts'
import { type MatchNotes, matchRun } from '../goldsrc/match-run.ts'
import { checkData } from './game-folder.ts'
import { ALL_MAPS } from './maps.ts'
import { ruleCvars } from './options.ts'
import type { DodSettings } from './settings.ts'

export type DodNotes = MatchNotes
export type DodRun = GameRun<DodSettings, DodNotes>

export const { begin, heard, configure, changeMap, commands, mapChanged, online, rotate } = matchRun<DodSettings>({
  mod: 'dod',
  ready: new Map(),
  allMaps: ALL_MAPS,
  maps: () => ALL_MAPS,
  checkData,
  modePlugin: () => undefined,
  live: ({ rules }) => ruleCvars(rules)
})
