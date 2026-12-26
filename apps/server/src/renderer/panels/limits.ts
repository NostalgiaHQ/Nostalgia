// Quake III Arena's Rules section: the limits a match ends at. Its controls are built once, then set from the settings
// form's draft on every render. A change goes back to that draft.
import { formatLimit, LIMIT_LABELS, limitSteps, limitUnused, stepLimit } from '../../games/quake3/options.ts'
import type { Limits } from '../../games/quake3/settings.ts'
import { type Row, setRow, setStepper, settingRow, stepper, type Stepper } from '../controls.ts'
import { $ } from '../dom.ts'
import { whenLabel } from '../settings-view.ts'
import type { GameData } from '../store.ts'
import { isActive } from '../view.ts'

type Control = { limit: keyof Limits; control: Stepper; row: Row }

const controls: Control[] = []
/** The limits the steppers show, which a step counts from. */
let shown: Limits | undefined

/** Builds a stepper for each limit. `change` takes the host's new value into the form's draft. */
export function init(change: (patch: Partial<Limits>) => void): void {
  for (const limit of Object.keys(limitSteps) as (keyof Limits)[]) {
    const label = LIMIT_LABELS[limit]
    const control = stepper(label, direction => {
      if (shown) change({ [limit]: stepLimit(limit, shown[limit], direction) })
    })
    const row = settingRow(label, control.root)
    $('#limitRows').append(row.root)
    controls.push({ limit, control, row })
  }
}

export function render(data: GameData<'quake3'>, draft: Limits): void {
  shown = draft
  const running = isActive(data.state.status)
  for (const { limit, control, row } of controls) {
    const values = limitSteps[limit]
    const value = draft[limit]
    const unused = limitUnused(limit, data.settings.mode)
    setStepper(
      control,
      formatLimit(limit, value),
      { min: value <= (values[0] ?? 0), max: value >= (values.at(-1) ?? 0) },
      !!unused
    )
    // The server takes a new limit from its console at once.
    setRow(row, whenLabel('now', running), unused, !!unused)
  }
}
