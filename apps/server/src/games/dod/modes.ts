// Day of Defeat's modes. Pure, so pages may import it.
import { DOD_MODES, type GameMode } from '../../shared/modes.ts'
import type { DodRole, DodRules } from './settings.ts'

export type DodMode = (typeof DOD_MODES)[number]

/** The plugin that makes a mode, for those the game's own rules don't. A host doesn't switch it: the mode brings it. */
export const MODE_PLUGINS: Readonly<Partial<Record<DodMode, string>>> = {
  dodtdm: 'nostalgia_dodtdm',
  dodrealism: 'nostalgia_realism'
}

/** The game's own rules, but with few enough snipers, machine guns and rockets that others fight. */
const USUAL: DodRules = {
  minutes: 20,
  kills: 100,
  friendlyFire: false,
  kickTeamKillers: true,
  evenTeams: true,
  teamCamera: true,
  footsteps: true,
  classes: { assault: -1, support: -1, snipers: 2, machineGunners: 2, rockets: 2 }
}

/** What a mode's new server has otherwise. In Realism mates can be shot, and most of a side carries a rifle. */
const OWN: Readonly<Partial<Record<DodMode, Partial<DodRules>>>> = {
  dodrealism: {
    minutes: 30,
    friendlyFire: true,
    classes: { assault: 2, support: 1, snipers: 1, machineGunners: 1, rockets: 1 }
  }
}

/** The rules a new server of `mode` has. */
export function startingRules(mode: DodMode): DodRules {
  const rules = { ...USUAL, ...OWN[mode] }
  return { ...rules, classes: { ...rules.classes } }
}

/** `rules` for a server that goes from one mode to another: a rule the host left as it came is the new mode's. */
export function rulesFor(rules: DodRules, from: DodMode, to: DodMode): DodRules {
  const [was, next] = [startingRules(from), startingRules(to)]
  const { classes: _, ...plain } = rules
  const kept = Object.entries(plain).filter(([rule, value]) => value !== was[rule as keyof typeof plain])
  const roles = Object.entries(rules.classes).filter(([role, limit]) => limit !== was.classes[role as DodRole])
  return { ...next, ...Object.fromEntries(kept), classes: { ...next.classes, ...Object.fromEntries(roles) } }
}

export const isDodMode = (value: unknown): value is DodMode => DOD_MODES.some(mode => mode === value)

/** `mode` as one of Day of Defeat's. Another game's mode is refused. */
export function dodMode(mode: GameMode): DodMode {
  if (!isDodMode(mode)) throw Error("Choose one of Day of Defeat's modes.")
  return mode
}
