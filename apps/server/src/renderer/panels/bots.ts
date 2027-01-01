// The Bots section: YaPB in Counter-Strike and Day of Defeat, Quake III Arena's own, Half-Life Deathmatch's jk_botti,
// and Nostalgia's own in Enemy Territory. Its controls are built once, then set from the settings form's draft on every
// render. A change goes back to that draft.
import { botApplies } from '../../games/cs16/options.ts'
import type { Bots } from '../../games/cs16/settings.ts'
import { fillLimit, skills } from '../../games/bots.ts'
import type { BotSettings } from '../../games/bots.ts'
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
import { botLimit as openArenaBotLimit } from '../../games/openarena/bots.ts'
import { botLimit } from '../../games/quake3/bots.ts'
import { $, element } from '../dom.ts'
import { botSentence, botsBlocked, bundledBotsBlocked, slotCells, whenLabel } from '../settings-view.ts'
import type { GameData } from '../store.ts'
import { isActive } from '../view.ts'

/** The bots being edited, saved values with the host's unsaved changes on top, and the slots the form holds. */
export type Draft = { bots: BotSettings | Bots; slots: number }
type Data =
  | GameData<'cs16'>
  | GameData<'quake3'>
  | GameData<'hldm'>
  | GameData<'dod'>
  | GameData<'et'>
  | GameData<'openarena'>
/** `most` is the most players bots fill this server to. */
type View = { data: Data; draft: Draft; most: number; running: boolean; blocked: string | undefined }

const updates: ((view: View) => void)[] = []

/** Adds a row to the section and remembers how to set it. */
function add(row: Row, update: (view: View) => void, className?: string): void {
  if (className) row.root.classList.add(className)
  $('#botRows').append(row.root)
  updates.push(update)
}

/**
 * Quake III Arena's and OpenArena's bots are in the games' own files and Enemy Territory's in its engine's library, so
 * nothing keeps them from a server that can start.
 */
function blockedReason(data: Data): string | undefined {
  if (data.game === 'cs16') return botsBlocked(data)
  if (data.game === 'hldm') return bundledBotsBlocked(data, 'Half-Life')
  if (data.game === 'dod') return bundledBotsBlocked(data, 'Day of Defeat')
  return undefined
}

const PROGRAMS: Readonly<Record<Data['game'], string>> = {
  cs16: 'YaPB',
  quake3: 'The game’s own',
  hldm: 'jk_botti',
  dod: 'YaPB',
  et: 'Nostalgia’s own',
  openarena: 'The game’s own'
}

function mostFor({ settings }: Data, slots: number): number {
  if (settings.game === 'quake3') return botLimit(settings.mode, slots)
  if (settings.game === 'openarena') return openArenaBotLimit(settings.mode, slots)
  return fillLimit(slots)
}

const isDuel = ({ settings }: Data): boolean =>
  (settings.game === 'quake3' && settings.mode === 'q3duel') ||
  (settings.game === 'openarena' && settings.mode === 'oaduel')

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
    const { most } = view
    fill = Math.min(view.draft.bots.fill, most)
    setStepper(
      fillTo,
      `${fill} ${fill === 1 ? 'player' : 'players'}`,
      { min: fill <= 1, max: fill >= most },
      !!view.blocked
    )
    const hint = isDuel(view.data)
      ? 'Tournament is one on one: with two, bots play each other until someone joins.'
      : 'Bots make up the rest and leave as people join.'
    setRow(fillRow, tag('fill', view), hint)
  })

  const skill = choice(
    'Skill',
    skills.map((name, index) => [index, name] as const),
    value => change({ skill: value })
  )
  const skillRow = settingRow('Skill', skill)
  add(skillRow, view => {
    setChoice(skill, view.draft.bots.skill, !!view.blocked)
    // The other games' bots take their skill as they join.
    const when = view.data.game === 'cs16' ? tag('skill', view) : whenLabel('new bots', view.running)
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
    // The other games' bots always join the smaller team.
    const { bots } = view.draft
    teamRow.root.hidden = !('team' in bots)
    if (!('team' in bots)) return
    setChoice(team, bots.team, !!view.blocked)
    setRow(teamRow, tag('team', view), undefined)
  })

  const spray = toggleSwitch('Bots allowed to spray', on => change({ spray: on }))
  const sprayRow = settingRow('Bots allowed to spray', spray)
  add(sprayRow, view => {
    // No other game's bots can.
    const { bots } = view.draft
    sprayRow.root.hidden = !('spray' in bots)
    if (!('spray' in bots)) return
    setSwitch(spray, bots.spray, !!view.blocked)
    setRow(sprayRow, tag('spray', view), 'Now and then a bot sprays a picture on a wall or the floor.')
  })
}

export function render(data: Data, draft: Draft, downloading: boolean): void {
  const running = isActive(data.state.status)
  const blocked = blockedReason(data)
  const most = mostFor(data, draft.slots)
  for (const update of updates) update({ data, draft, most, running, blocked })

  $('#botProgram').textContent = PROGRAMS[data.game]
  $('#botsBlocked').hidden = !blocked
  $('#botsBlockedText').textContent = blocked ?? ''
  const download = $<HTMLButtonElement>('#installBots')
  download.hidden = data.game !== 'cs16' || !data.installed || data.botsInstalled
  download.disabled = downloading || running
  download.textContent = downloading ? 'Downloading…' : 'Download YaPB'
  $('#botGroup').classList.toggle('off', !draft.bots.enabled || !!blocked)

  // What they do, within what this server's mode has room for.
  const bots = { ...draft.bots, fill: Math.min(draft.bots.fill, most) }
  $('#botSlots').replaceChildren(...slotCells(bots, data.state, draft.slots).map(slot => element('i', undefined, slot)))
  const saved = JSON.stringify(draft.bots) === JSON.stringify(data.settings.bots)
  $('#botSentence').replaceChildren(
    ...botSentence(bots, data.state, draft.slots, saved).map(({ text, strong }) =>
      strong ? element('b', text) : document.createTextNode(text)
    )
  )
}
