// Enemy Territory's Rules section: how long a match and its warm-up last, the rules that are on or off, and how many heavy
// weapons a team may carry. Its controls are built once, then set from the settings form's draft on every render. A change
// goes back to that draft.
import {
  formatTime,
  formatWarmup,
  formatWeapon,
  MINUTE_STEPS,
  SWITCHES,
  WARMUP_STEPS,
  WEAPON_STEPS,
  WEAPONS
} from '../../games/et/options.ts'
import type { EtRules, EtWeapon } from '../../games/et/settings.ts'
import type { Applies } from '../../games/game.ts'
import { stepThrough } from '../../games/limits.ts'
import { setRow, setStepper, setSwitch, settingRow, stepper, toggleSwitch } from '../controls.ts'
import { $ } from '../dom.ts'
import { whenLabel } from '../settings-view.ts'
import type { GameData } from '../store.ts'
import { isActive } from '../view.ts'

/** What the host changed: a rule, or one weapon's limit. */
export type EtChange = Partial<Omit<EtRules, 'weapons'>> & { weapons?: Partial<Record<EtWeapon, number>> }

/** Sets a control and its row from the server and the form's draft. */
type Update = (data: GameData<'et'>, draft: EtRules) => void

const updates: Update[] = []

/** When a saved change reaches a running server: at once, unless `applies` says otherwise. */
const when = (data: GameData<'et'>, applies: Applies = 'now'): string => whenLabel(applies, isActive(data.state.status))

type Stepped = {
  label: string
  hint?: string
  applies?: Applies
  steps: readonly number[]
  format(value: number): string
  read(rules: EtRules): number
  write(value: number): EtChange
}

export function init(change: (patch: EtChange) => void): void {
  const addStepper = (rows: string, { label, hint, applies, steps, format, read, write }: Stepped) => {
    let shown = 0
    const control = stepper(label, direction => change(write(stepThrough(steps, shown, direction))))
    const row = settingRow(label, control.root)
    $(rows).append(row.root)
    updates.push((data, draft) => {
      shown = read(draft)
      const ends = { min: stepThrough(steps, shown, -1) === shown, max: stepThrough(steps, shown, 1) === shown }
      setStepper(control, format(shown), ends, false)
      setRow(row, when(data, applies), hint)
    })
  }
  addStepper('#etMatchRows', {
    label: 'Time limit',
    hint: 'The attackers have this long to finish the map.',
    applies: 'next match',
    steps: MINUTE_STEPS,
    format: formatTime,
    read: rules => rules.minutes,
    write: minutes => ({ minutes })
  })
  addStepper('#etMatchRows', {
    label: 'Warm-up',
    hint: 'Time to join and pick a class before each match.',
    steps: WARMUP_STEPS,
    format: formatWarmup,
    read: rules => rules.warmup,
    write: warmup => ({ warmup })
  })
  for (const { rule, label, hint } of SWITCHES) {
    const control = toggleSwitch(label, on => change({ [rule]: on }))
    const row = settingRow(label, control)
    $('#etRuleRows').append(row.root)
    updates.push((data, draft) => {
      setSwitch(control, draft[rule], false)
      setRow(row, when(data), hint)
    })
  }
  for (const { weapon, label, hint } of WEAPONS)
    addStepper('#etWeaponRows', {
      label,
      hint,
      steps: WEAPON_STEPS,
      format: formatWeapon,
      read: rules => rules.weapons[weapon],
      write: limit => ({ weapons: { [weapon]: limit } })
    })
}

export function render(data: GameData<'et'>, draft: EtRules): void {
  for (const update of updates) update(data, draft)
}
