// Counter-Strike's Rules section. Its controls are built once from the shared rule definitions, then set from the settings form's draft on every render. A change goes back to that draft.
import { formatMinutes, formatMoney, ruleApplies, step, steps, type Steps } from '../../games/cs16/options.ts'
import type { Rules } from '../../games/cs16/settings.ts'
import {
  choice,
  type Row,
  setChoice,
  setRow,
  setStepper,
  setSwitch,
  settingRow,
  stepper,
  toggleSwitch
} from '../controls.ts'
import { $ } from '../dom.ts'
import { type AmxxState, amxxBlocked, modeLock, shieldBlocked, whenLabel } from '../settings-view.ts'
import type { GameData } from '../store.ts'
import { isActive } from '../view.ts'

/** The settings being edited: saved values with the host's unsaved changes on top. */
export type Draft = { rules: Rules }
export type Change = { rules?: Partial<Rules> }
type View = { data: GameData<'cs16'>; draft: Draft; running: boolean }

const updates: ((view: View) => void)[] = []

type Switches<T> = { [K in keyof T]: T[K] extends boolean ? K : never }[keyof T]

/** Adds a row to `list` and remembers how to set it. */
function add(list: string, row: Row, update: (view: View) => void, className?: string): void {
  if (className) row.root.classList.add(className)
  $(list).append(row.root)
  updates.push(update)
}

/** The reason a rule can't be changed here, if any: a game mode sets it, or it needs AMX Mod X. */
function ruleLock(rule: keyof Rules, { data }: View): string | undefined {
  const amxx: AmxxState = {
    available: data.amxxAvailable,
    enabled: data.settings.amxx.enabled,
    gamedataMismatch: data.gamedataMismatch,
    plugins: data.settings.amxx.plugins
  }
  if (rule === 'shield') return shieldBlocked(amxx)
  if (rule === 'bombTimer') return amxxBlocked(amxx)
  // The warmup is a plugin's too, and the modes that own their rounds have none.
  if (rule === 'warmup') return amxxBlocked(amxx) ?? modeLock(rule, amxx)
  return modeLock(rule, amxx)
}

function ruleSwitch(change: (patch: Change) => void, rule: Switches<Rules>, label: string, hint?: string): void {
  const control = toggleSwitch(label, on => change({ rules: { [rule]: on } }))
  const row = settingRow(label, control)
  add('#ruleRows', row, view => {
    const lock = ruleLock(rule, view)
    setSwitch(control, view.draft.rules[rule], !!lock)
    setRow(row, whenLabel(ruleApplies[rule], view.running), lock ?? hint, !!lock)
  })
}

function ruleStepper(
  change: (patch: Change) => void,
  rule: Steps,
  label: string,
  format: (value: number) => string
): void {
  const values = steps[rule]
  let current = 0
  const control = stepper(label, direction => change({ rules: { [rule]: step(values, current, direction) } }))
  const row = settingRow(label, control.root)
  add('#roundRows', row, view => {
    current = view.draft.rules[rule]
    const lock = ruleLock(rule, view)
    setStepper(
      control,
      format(current),
      { min: current <= (values[0] ?? 0), max: current >= (values.at(-1) ?? 0) },
      !!lock
    )
    setRow(row, whenLabel(ruleApplies[rule], view.running), lock, !!lock)
  })
}

export function init(change: (patch: Change) => void): void {
  ruleSwitch(change, 'friendlyFire', 'Friendly fire')
  ruleSwitch(change, 'shield', 'Tactical shield', 'Counter-terrorists may buy it.')
  ruleSwitch(change, 'bombTimer', 'Bomb countdown', 'The round timer counts down the planted bomb.')
  ruleSwitch(change, 'warmup', 'Warmup', 'The first round on a map counts down as a warmup, then the match restarts.')
  ruleSwitch(change, 'teamBalance', 'Team balance', 'Teams differ by two players at most.')
  ruleSwitch(change, 'allTalk', 'All talk', 'Both teams and the dead hear everyone.')
  ruleSwitch(change, 'flashlight', 'Flashlight')
  ruleSwitch(change, 'footsteps', 'Footsteps')
  ruleSwitch(
    change,
    'kickTeamKillers',
    'Kick team killers',
    'After three team kills, and idle players after two rounds. Never admins.'
  )
  const view = choice(
    'Dead players watch',
    [
      ['eyes', 'Team, first person'],
      ['team', 'Own team'],
      ['any', 'Anyone']
    ] as const,
    value => change({ rules: { deadView: value } })
  )
  const viewRow = settingRow('Dead players watch', view)
  add('#ruleRows', viewRow, ({ draft, running }) => {
    setChoice(view, draft.rules.deadView, false)
    setRow(viewRow, whenLabel(ruleApplies.deadView, running), undefined)
  })
  ruleStepper(change, 'roundTime', 'Round time', formatMinutes)
  ruleStepper(change, 'freezeTime', 'Freeze time', seconds => `${seconds} s`)
  ruleStepper(change, 'buyTime', 'Buy time', formatMinutes)
  ruleStepper(change, 'startMoney', 'Start money', formatMoney)
}

export function render(data: GameData<'cs16'>, draft: Draft): void {
  const view: View = { data, draft, running: isActive(data.state.status) }
  for (const update of updates) update(view)
}
