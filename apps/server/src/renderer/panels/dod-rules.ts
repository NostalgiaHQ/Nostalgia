// Day of Defeat's Rules section: when a map ends, the rules that are on or off, and how many players each kind of class
// may have. Team Deathmatch alone has a kill limit, and Snipers Only no choice of classes. Its controls are built once, then set from the settings form's draft on every render. A change goes back to
// that draft.
import {
  CLASS_STEPS,
  formatClass,
  formatKills,
  KILL_STEPS,
  limitsClasses,
  MINUTE_STEPS,
  ROLES,
  SWITCHES
} from '../../games/dod/options.ts'
import type { DodRole, DodRules } from '../../games/dod/settings.ts'
import { formatMinutes, stepThrough } from '../../games/limits.ts'
import { setRow, setStepper, setSwitch, settingRow, stepper, toggleSwitch } from '../controls.ts'
import { $ } from '../dom.ts'
import { whenLabel } from '../settings-view.ts'
import type { GameData } from '../store.ts'
import { isActive } from '../view.ts'

/** What the host changed: a rule, or one role's limit. */
export type DodChange = Partial<Omit<DodRules, 'classes'>> & { classes?: Partial<Record<DodRole, number>> }

/** Sets a control and its row from the server and the form's draft. */
type Update = (data: GameData<'dod'>, draft: DodRules) => void

const updates: Update[] = []

/** Every rule reaches a running server at once. */
const when = (data: GameData<'dod'>): string => whenLabel('now', isActive(data.state.status))

type Stepped = {
  label: string
  hint?: string
  steps: readonly number[]
  format(value: number): string
  read(rules: DodRules): number
  write(value: number): DodChange
  /** Whether the server's mode has this limit. */
  shown?(data: GameData<'dod'>): boolean
}

export function init(change: (patch: DodChange) => void): void {
  const addStepper = (rows: string, { label, hint, steps, format, read, write, shown: has }: Stepped) => {
    let shown = 0
    const control = stepper(label, direction => change(write(stepThrough(steps, shown, direction))))
    const row = settingRow(label, control.root)
    $(rows).append(row.root)
    updates.push((data, draft) => {
      row.root.hidden = !(has?.(data) ?? true)
      shown = read(draft)
      const ends = { min: stepThrough(steps, shown, -1) === shown, max: stepThrough(steps, shown, 1) === shown }
      setStepper(control, format(shown), ends, false)
      setRow(row, when(data), hint)
    })
  }
  addStepper('#dodLimitRows', {
    label: 'Time limit',
    steps: MINUTE_STEPS,
    format: formatMinutes,
    read: rules => rules.minutes,
    write: minutes => ({ minutes })
  })
  addStepper('#dodLimitRows', {
    label: 'Kill limit',
    hint: 'The first side with this many kills wins the map.',
    steps: KILL_STEPS,
    format: formatKills,
    read: rules => rules.kills,
    write: kills => ({ kills }),
    shown: ({ settings }) => settings.mode === 'dodtdm'
  })
  for (const { rule, label, hint } of SWITCHES) {
    const control = toggleSwitch(label, on => change({ [rule]: on }))
    const row = settingRow(label, control)
    $('#dodRuleRows').append(row.root)
    updates.push((data, draft) => {
      setSwitch(control, draft[rule], false)
      setRow(row, when(data), hint)
    })
  }
  for (const { role, label, hint } of ROLES)
    addStepper('#dodClassRows', {
      label,
      hint,
      steps: CLASS_STEPS,
      format: formatClass,
      read: rules => rules.classes[role],
      write: limit => ({ classes: { [role]: limit } })
    })
}

export function render(data: GameData<'dod'>, draft: DodRules): void {
  for (const update of updates) update(data, draft)
  $('#dodClassGroup').hidden = !limitsClasses(data.settings.mode)
}
