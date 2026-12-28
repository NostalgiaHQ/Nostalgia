// The Bots section of the games that have bots: Counter-Strike's YaPB and Half-Life Deathmatch's jk_botti. Its controls
// are built once, then set from the settings form's draft on every render. A change goes back to that draft.
import { botApplies } from '../../games/cs16/options.ts'
import type { Bots } from '../../games/cs16/settings.ts'
import { fillLimit, skills } from '../../games/goldsrc/bots.ts'
import type { BotSettings } from '../../games/goldsrc/settings.ts'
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
import { $, element } from '../dom.ts'
import { botSentence, botsBlocked, hldmBotsBlocked, slotCells, whenLabel } from '../settings-view.ts'
import type { GameData } from '../store.ts'
import { isActive } from '../view.ts'

/** The bots being edited, saved values with the host's unsaved changes on top, and the slots the form holds. */
export type Draft = { bots: BotSettings | Bots; slots: number }
type Data = GameData<'cs16'> | GameData<'hldm'>
type View = { data: Data; draft: Draft; running: boolean; blocked: string | undefined }

const updates: ((view: View) => void)[] = []

/** Adds a row to the section and remembers how to set it. */
function add(row: Row, update: (view: View) => void, className?: string): void {
  if (className) row.root.classList.add(className)
  $('#botRows').append(row.root)
  updates.push(update)
}

const blockedReason = (data: Data): string | undefined =>
  data.game === 'cs16' ? botsBlocked(data) : hldmBotsBlocked(data)

export function init(change: (patch: Partial<Bots>) => void): void {
  const tag = (key: keyof Bots, { running }: View) => whenLabel(botApplies[key], running)

  const enabled = toggleSwitch('Bots', on => change({ enabled: on }))
  const master = settingRow('Bots', enabled)
  add(
    master,
    view => {
      setSwitch(enabled, view.draft.bots.enabled, !!view.blocked)
      const hint = 'At home on the 12 classic maps. On the newer ones they are weak, and learn the way from people.'
      setRow(master, tag('enabled', view), view.data.game === 'hldm' ? hint : undefined)
    },
    'master'
  )

  let fill = 0
  const fillTo = stepper('Fill to', direction => change({ fill: fill + direction }))
  const fillRow = settingRow('Fill to', fillTo.root)
  add(fillRow, view => {
    const most = fillLimit(view.draft.slots)
    fill = Math.min(view.draft.bots.fill, most)
    setStepper(
      fillTo,
      `${fill} ${fill === 1 ? 'player' : 'players'}`,
      { min: fill <= 1, max: fill >= most },
      !!view.blocked
    )
    setRow(fillRow, tag('fill', view), 'Bots make up the rest and leave as people join.')
  })

  const skill = choice(
    'Skill',
    skills.map((name, index) => [index, name] as const),
    value => change({ skill: value })
  )
  const skillRow = settingRow('Skill', skill)
  add(skillRow, view => {
    setChoice(skill, view.draft.bots.skill, !!view.blocked)
    // Half-Life's bots take their skill as they join.
    const when = view.data.game === 'hldm' ? whenLabel('new bots', view.running) : tag('skill', view)
    setRow(skillRow, when, undefined)
  })

  const empty = toggleSwitch('Play on an empty server', on => change({ playWhenEmpty: on }))
  const emptyRow = settingRow('Play on an empty server', empty)
  add(emptyRow, view => {
    setSwitch(empty, view.draft.bots.playWhenEmpty, !!view.blocked)
    setRow(emptyRow, tag('playWhenEmpty', view), 'Bots keep playing while no one is on.')
  })

  const team = choice(
    "Bots' team",
    [
      ['any', 'Both'],
      ['T', 'T'],
      ['CT', 'CT']
    ] as const,
    value => change({ team: value })
  )
  const teamRow = settingRow("Bots' team", team)
  add(teamRow, view => {
    // Half-Life's bots always join the smaller team.
    const { bots } = view.draft
    teamRow.root.hidden = !('team' in bots)
    if (!('team' in bots)) return
    setChoice(team, bots.team, !!view.blocked)
    setRow(teamRow, tag('team', view), undefined)
  })
}

export function render(data: Data, draft: Draft, downloading: boolean): void {
  const running = isActive(data.state.status)
  const blocked = blockedReason(data)
  for (const update of updates) update({ data, draft, running, blocked })

  $('#botProgram').textContent = data.game === 'cs16' ? 'YaPB' : 'jk_botti'
  $('#botsBlocked').hidden = !blocked
  $('#botsBlockedText').textContent = blocked ?? ''
  const download = $<HTMLButtonElement>('#installBots')
  download.hidden = data.game !== 'cs16' || !data.installed || data.botsInstalled
  download.disabled = downloading || running
  download.textContent = downloading ? 'Downloading…' : 'Download YaPB'
  $('#botGroup').classList.toggle('off', !draft.bots.enabled || !!blocked)

  $('#botSlots').replaceChildren(
    ...slotCells(draft.bots, data.state, draft.slots).map(slot => element('i', undefined, slot))
  )
  const saved = JSON.stringify(draft.bots) === JSON.stringify(data.settings.bots)
  $('#botSentence').replaceChildren(
    ...botSentence(draft.bots, data.state, draft.slots, saved).map(({ text, strong }) =>
      strong ? element('b', text) : document.createTextNode(text)
    )
  )
}
