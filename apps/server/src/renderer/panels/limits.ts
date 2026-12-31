// The limits a match ends at, in the Rules section of a game built on Quake III Arena's code. Each game has its own rows,
// made here from its words and values. The controls are built once, then set from the settings form's draft on every
// render. A change goes back to that draft.
import * as openarena from '../../games/openarena/options.ts'
import type { Limits as OpenArenaLimits } from '../../games/openarena/settings.ts'
import * as quake3 from '../../games/quake3/options.ts'
import type { Limits as Quake3Limits } from '../../games/quake3/settings.ts'
import type { GameMode } from '../../shared/modes.ts'
import { type Row, setRow, setStepper, settingRow, stepper, type Stepper } from '../controls.ts'
import { $ } from '../dom.ts'
import { whenLabel } from '../settings-view.ts'
import type { AppData } from '../store.ts'
import { isActive } from '../view.ts'

/** A game's limits: the values each walks through and its words. */
type LimitOptions<Key extends string, Mode extends GameMode> = {
  limitSteps: Readonly<Record<Key, readonly number[]>>
  LIMIT_LABELS: Readonly<Record<Key, string>>
  formatLimit(limit: Key, value: number): string
  stepLimit(limit: Key, current: number, direction: 1 | -1): number
  limitUnused(limit: Key, mode: Mode): string | undefined
}

export type LimitRows<Key extends string, Mode extends GameMode> = {
  /** Builds a stepper for each limit. `change` takes the host's new value into the form's draft. */
  init(change: (patch: Partial<Record<Key, number>>) => void): void
  render(data: Pick<AppData, 'state'>, mode: Mode, draft: Readonly<Record<Key, number>>): void
}

function limitRows<Key extends string, Mode extends GameMode>(
  place: string,
  { limitSteps, LIMIT_LABELS, formatLimit, stepLimit, limitUnused }: LimitOptions<Key, Mode>
): LimitRows<Key, Mode> {
  const controls: { limit: Key; control: Stepper; row: Row }[] = []
  /** The limits the steppers show, which a step counts from. */
  let shown: Readonly<Record<Key, number>> | undefined
  return {
    init(change) {
      for (const limit of Object.keys(limitSteps) as Key[]) {
        const label = LIMIT_LABELS[limit]
        const control = stepper(label, direction => {
          if (shown) change({ [limit]: stepLimit(limit, shown[limit], direction) } as Partial<Record<Key, number>>)
        })
        const row = settingRow(label, control.root)
        $(place).append(row.root)
        controls.push({ limit, control, row })
      }
    },
    render({ state }, mode, draft) {
      shown = draft
      const running = isActive(state.status)
      for (const { limit, control, row } of controls) {
        const values = limitSteps[limit]
        const value = draft[limit]
        const unused = limitUnused(limit, mode)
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
  }
}

export const quake3Limits = limitRows<keyof Quake3Limits, quake3.LimitMode>('#limitRows', quake3)
export const openarenaLimits = limitRows<keyof OpenArenaLimits, openarena.LimitMode>('#openarenaLimitRows', openarena)
