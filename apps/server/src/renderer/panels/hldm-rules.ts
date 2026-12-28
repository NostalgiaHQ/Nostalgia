// Half-Life Deathmatch's Rules section: when a match ends, and the rules that are on or off. Its controls are built
// once, then set from the settings form's draft on every render. A change goes back to that draft.
import {
  formatLimit,
  type HldmLimit,
  LIMIT_LABELS,
  limitLabel,
  limitSteps,
  ruleUnused,
  stepLimit,
  SWITCHES
} from '../../games/hldm/options.ts'
import type { HldmRules } from '../../games/hldm/settings.ts'
import { setRow, setStepper, setSwitch, settingRow, stepper, toggleSwitch } from '../controls.ts'
import { $ } from '../dom.ts'
import { whenLabel } from '../settings-view.ts'
import type { GameData } from '../store.ts'
import { isActive } from '../view.ts'

/** Sets a control and its row from the server and the form's draft. */
type Update = (data: GameData<'hldm'>, draft: HldmRules) => void

const updates: Update[] = []

/** Every rule reaches a running server at once. */
const when = (data: GameData<'hldm'>): string => whenLabel('now', isActive(data.state.status))

/** Builds the section. `change` takes the host's new value into the form's draft. */
export function init(change: (patch: Partial<HldmRules>) => void): void {
  for (const limit of Object.keys(limitSteps) as HldmLimit[]) {
    const label = LIMIT_LABELS[limit]
    const values = limitSteps[limit]
    let shown = 0
    const control = stepper(label, direction => change({ [limit]: stepLimit(limit, shown, direction) }))
    const row = settingRow(label, control.root)
    $('#hldmLimitRows').append(row.root)
    updates.push((data, draft) => {
      shown = draft[limit]
      const ends = { min: shown <= (values[0] ?? 0), max: shown >= (values.at(-1) ?? 0) }
      const { mode } = data.settings
      row.text.textContent = limitLabel(limit, mode)
      control.root.setAttribute('aria-label', limitLabel(limit, mode))
      setStepper(control, formatLimit(limit, shown, mode), ends, false)
      setRow(row, when(data), undefined)
    })
  }
  for (const { rule, label, hint } of SWITCHES) {
    const control = toggleSwitch(label, on => change({ [rule]: on }))
    const row = settingRow(label, control)
    $('#hldmRuleRows').append(row.root)
    updates.push((data, draft) => {
      const unused = ruleUnused(rule, data.settings.mode)
      setSwitch(control, draft[rule], !!unused)
      setRow(row, when(data), unused ?? hint, !!unused)
    })
  }
}

export function render(data: GameData<'hldm'>, draft: HldmRules): void {
  for (const update of updates) update(data, draft)
}
