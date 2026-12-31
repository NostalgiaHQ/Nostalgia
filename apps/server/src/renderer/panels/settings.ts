// The settings form: General (name, starting map, players, network and port), Rules and Bots, saved together. Admins sits
// in the same form but applies at once (admins.ts).
import { gameOf, modeInfo, modeOf } from '../../shared/games.ts'
import { $, $$, errorMessage, on } from '../dom.ts'
import { download, downloading } from '../downloads.ts'
import type { Bots, Rules } from '../../games/cs16/settings.ts'
import type { BotSettings } from '../../games/bots.ts'
import type { DodRules } from '../../games/dod/settings.ts'
import type { EtRules } from '../../games/et/settings.ts'
import type { HldmRules } from '../../games/hldm/settings.ts'
import type { Limits as OpenArenaLimits } from '../../games/openarena/settings.ts'
import type { Limits, PlayerFiles } from '../../games/quake3/settings.ts'
import type { CommonSettings, Settings } from '../../shared/types.ts'
import { saveForm, settle, withEdits } from '../forms.ts'
import { notify } from '../notify.ts'
import { savingNote } from '../settings-view.ts'
import { onSelect } from '../nav.ts'
import { type AppData, apply, current } from '../store.ts'
import { accessNote, accessOf, internetLabel, isActive, isBusy, networkOf, passwordNote } from '../view.ts'
import * as game from './game.ts'
import * as botRows from './bots.ts'
import * as dodRuleRows from './dod-rules.ts'
import * as etRuleRows from './et-rules.ts'
import * as hldmRuleRows from './hldm-rules.ts'
import * as joinPassword from './join-password.ts'
import { openarenaLimits, quake3Limits } from './limits.ts'
import * as playerFilesChoice from './player-files.ts'
import { fillMaps } from '../map-select.ts'

const api = () => window.nostalgia
const input = (id: string) => $<HTMLInputElement>('#' + id)
const choice = (id: string) => $<HTMLSelectElement>('#' + id)
const startup = ['mapChoice', 'maxPlayers', 'port', 'access'] as const
/** Each form field and the settings it edits. */
const fields: Record<string, string[]> = {
  serverName: ['name'],
  mapChoice: ['map'],
  maxPlayers: ['slots'],
  port: ['port'],
  joinPassword: ['joinPassword'],
  access: ['lan', 'listed']
}
/** The host's edits so far, so a save that finishes late doesn't refill over newer ones. */
let edits = 0
/**
 * Settings the host changed since the form was filled, with the edit count of each one's last change. Only these
 * are saved, so a change made in another tab stays. By name: the common ones, and those of the server's game.
 */
const edited = new Map<string, number>()
/** Counter-Strike's Rules and Bots sections' values: saved ones, or the host's unsaved changes once edited. */
let rules: Rules
let bots: Bots
/** The other games' bots, likewise: only Counter-Strike's have a team. */
let plainBots: BotSettings
/** Quake III Arena's Rules section's values, kept the same way. */
let limits: Limits
/** OpenArena's, kept the same way. */
let openArenaRules: OpenArenaLimits
/** Where Quake III Arena's players get the full game, kept the same way. */
let playerFiles: PlayerFiles
/** Half-Life Deathmatch's Rules section's values, kept the same way. */
let hldmRules: HldmRules
/** Day of Defeat's Rules section's values, kept the same way. */
let dodRules: DodRules
/** Enemy Territory's Rules section's values, kept the same way. */
let etRules: EtRules

function showError(message = ''): void {
  const box = $('#error')
  box.textContent = message
  box.hidden = !message
}

/** Puts the saved settings in the form. With `keep`, fields the host edited keep their unsaved values. */
function fill(keep = false): void {
  const { settings, maps } = current()
  if (!keep) edited.clear()
  // A game mode change changes the maps on offer: an edited map the server no longer offers gives way to the saved one.
  const mapChoice = choice('mapChoice')
  const chosen = mapChoice.value
  if (fillMaps(mapChoice, maps, modeOf(settings)) && mapChoice.value !== chosen) edited.delete('map')
  const set = (key: string, write: () => void) => {
    if (!edited.has(key)) write()
  }
  set('name', () => {
    input('serverName').value = settings.name
  })
  set('map', () => {
    mapChoice.value = settings.map
  })
  set('slots', () => {
    input('maxPlayers').value = String(settings.slots)
  })
  set('port', () => {
    input('port').value = String(settings.port)
  })
  set('joinPassword', () => {
    input('joinPassword').value = settings.joinPassword
  })
  const internet = $('#access option[value="internet"]')
  const label = internetLabel(gameOf(settings))
  // Written only when it is another: the list may be open.
  if (internet.textContent !== label) internet.textContent = label
  set('lan', () => {
    choice('access').value = accessOf(settings)
  })
  switch (settings.game) {
    case 'cs16':
      set('rules', () => {
        rules = settings.rules
      })
      set('bots', () => {
        bots = settings.bots
      })
      break
    case 'quake3':
      set('limits', () => {
        limits = settings.limits
      })
      set('playerFiles', () => {
        playerFiles = settings.playerFiles
      })
      set('bots', () => {
        plainBots = settings.bots
      })
      break
    case 'hldm':
      set('rules', () => {
        hldmRules = settings.rules
      })
      set('bots', () => {
        plainBots = settings.bots
      })
      break
    case 'dod':
      set('rules', () => {
        dodRules = settings.rules
      })
      set('bots', () => {
        plainBots = settings.bots
      })
      break
    case 'et':
      set('rules', () => {
        etRules = settings.rules
      })
      set('bots', () => {
        plainBots = settings.bots
      })
      break
    case 'openarena':
      set('limits', () => {
        openArenaRules = settings.limits
      })
      set('bots', () => {
        plainBots = settings.bots
      })
      break
    default:
      // Every game fills in its own sections above: one that doesn't fails the type check.
      settings satisfies never
  }
  showNote()
}

/** The note under the Network choice, for the choice and port in the form. */
function showNote(): void {
  const note = accessNote(
    choice('access').value,
    input('port').valueAsNumber || current().settings.port,
    gameOf(current().settings),
    current().servicePort,
    input('joinPassword').value !== ''
  )
  $('#warning').textContent = note ?? ''
  $('#warning').hidden = !note
}

/** The slots the form holds, while it holds a valid number, for the bot slot strip. */
function slots(): number {
  const value = input('maxPlayers').valueAsNumber
  return Number.isInteger(value) && value >= 2 && value <= 32 ? value : current().settings.slots
}

/** Draws the sections of the server's game: its Rules and Bots, and Quake III Arena's files. */
function drawGame(data: AppData): void {
  if (data.game === 'cs16') {
    game.render(data, { rules })
    botRows.render(data, { bots, slots: slots() }, downloading() === 'bots')
  } else if (data.game === 'hldm') {
    hldmRuleRows.render(data, hldmRules)
    botRows.render(data, { bots: plainBots, slots: slots() }, false)
  } else if (data.game === 'dod') {
    dodRuleRows.render(data, dodRules)
    botRows.render(data, { bots: plainBots, slots: slots() }, false)
  } else if (data.game === 'et') {
    etRuleRows.render(data, etRules)
    botRows.render(data, { bots: plainBots, slots: slots() }, false)
  } else if (data.game === 'openarena') {
    openarenaLimits.render(data, data.settings.mode, openArenaRules)
    botRows.render(data, { bots: plainBots, slots: slots() }, false)
  } else {
    quake3Limits.render(data, data.settings.mode, limits)
    playerFilesChoice.render(data, playerFiles)
    botRows.render(data, { bots: plainBots, slots: slots() }, false)
  }
}

/** Takes the choice of where players get the full game into the draft. */
function changePlayerFiles(files: PlayerFiles): void {
  edits++
  playerFiles = files
  edited.set('playerFiles', edits)
  drawGame(current())
}

/** Takes a change from Quake III Arena's Rules section into the draft. */
function changeLimits(patch: Partial<Limits>): void {
  edits++
  limits = { ...limits, ...patch }
  edited.set('limits', edits)
  drawGame(current())
}

/** Takes a change from OpenArena's Rules section into the draft. */
function changeOpenArenaRules(patch: Partial<OpenArenaLimits>): void {
  edits++
  openArenaRules = { ...openArenaRules, ...patch }
  edited.set('limits', edits)
  drawGame(current())
}

/** Takes a change from Half-Life Deathmatch's Rules section into the draft. */
function changeHldmRules(patch: Partial<HldmRules>): void {
  edits++
  hldmRules = { ...hldmRules, ...patch }
  edited.set('rules', edits)
  drawGame(current())
}

/** Takes a change from Day of Defeat's Rules section into the draft. */
function changeDodRules({ classes, ...patch }: dodRuleRows.DodChange): void {
  edits++
  dodRules = { ...dodRules, ...patch, classes: { ...dodRules.classes, ...classes } }
  edited.set('rules', edits)
  drawGame(current())
}

/** Takes a change from Enemy Territory's Rules section into the draft. */
function changeEtRules({ weapons, ...patch }: etRuleRows.EtChange): void {
  edits++
  etRules = { ...etRules, ...patch, weapons: { ...etRules.weapons, ...weapons } }
  edited.set('rules', edits)
  drawGame(current())
}

/** The settings as the form has them: the common ones, and those of the server's game. */
function formSettings(saved: Settings, common: Partial<Omit<CommonSettings, 'game'>>): Settings {
  switch (saved.game) {
    case 'cs16':
      return { ...saved, ...common, rules, bots }
    case 'quake3':
      return { ...saved, ...common, limits, playerFiles, bots: plainBots }
    case 'hldm':
      return { ...saved, ...common, rules: hldmRules, bots: plainBots }
    case 'dod':
      return { ...saved, ...common, rules: dodRules, bots: plainBots }
    case 'et':
      return { ...saved, ...common, rules: etRules, bots: plainBots }
    case 'openarena':
      return { ...saved, ...common, limits: openArenaRules, bots: plainBots }
  }
}

/** Takes a change from the Bots section into the draft of the server's game. */
function changeBots(patch: Partial<Bots>): void {
  edits++
  if (current().game !== 'cs16') {
    // The rows that show are the settings these bots have: none is the team.
    const { team: _team, ...own } = patch
    plainBots = { ...plainBots, ...own }
  } else bots = { ...bots, ...patch }
  edited.set('bots', edits)
  drawGame(current())
}

/** Takes a change from Counter-Strike's Rules section into the draft. */
function change(patch: game.Change): void {
  edits++
  if (patch.rules) {
    rules = { ...rules, ...patch.rules }
    edited.set('rules', edits)
  }
  drawGame(current())
}

function guard<T>(task: () => Promise<T>): () => Promise<T | undefined> {
  return async () => {
    showError()
    try {
      return await task()
    } catch (error) {
      showError(errorMessage(error))
      return undefined
    }
  }
}

export function init(): void {
  game.init(change)
  botRows.init(changeBots)
  quake3Limits.init(changeLimits)
  openarenaLimits.init(changeOpenArenaRules)
  hldmRuleRows.init(changeHldmRules)
  dodRuleRows.init(changeDodRules)
  etRuleRows.init(changeEtRules)
  playerFilesChoice.init(changePlayerFiles)
  joinPassword.init()
  fill()
  $('#settings').addEventListener('input', event => {
    // The Admins section's fields belong to a form of their own.
    if ((event.target as HTMLInputElement).form?.id !== 'settings') return
    const keys = fields[(event.target as Element).id] ?? []
    edits++
    for (const key of keys) edited.set(key, edits)
    if (keys.includes('slots')) drawGame(current())
    if (keys.includes('lan') || keys.includes('port') || keys.includes('joinPassword')) showNote()
  })
  on(
    '#installBots',
    'click',
    guard(() => download('bots', () => api().installBots())),
    notify
  )
  on(
    '#revert',
    'click',
    () => {
      fill()
      drawGame(current())
      showError()
    },
    notify
  )
  on(
    '#settings',
    'submit',
    guard(async () => {
      const saved = current().settings
      const submitted = new Map(edited)
      const common = {
        name: input('serverName').value,
        map: choice('mapChoice').value,
        slots: input('maxPlayers').valueAsNumber,
        port: input('port').valueAsNumber,
        joinPassword: input('joinPassword').value.trim(),
        ...networkOf(choice('access').value)
      }
      const form = formSettings(saved, common)
      const settings = withEdits<Record<string, unknown>>(saved, form, submitted.keys()) as Settings
      // The fields stay usable while it saves; edits made meanwhile stay in the form, still unsaved. The fields this
      // save stored are no longer edits, so a later change from another tab shows in them again.
      if (
        !(await saveForm(
          async () => apply(await api().save(settings)),
          () => edits,
          () => fill()
        ))
      ) {
        settle(edited, submitted)
        fill(true)
      }
      notify('Settings saved.')
    }),
    notify
  )
  onSelect(() => fill(true))
}

/** Forgets the host's unsaved edits: the page shows another server now. */
export function reset(): void {
  edited.clear()
  joinPassword.show(false)
  showError()
}

export function render(data: AppData): void {
  const active = isActive(data.state.status)
  const busy = downloading()
  fill(true)
  for (const id of startup) $<HTMLInputElement | HTMLSelectElement>('#' + id).disabled = active || busy === 'engine'
  $('#live').hidden = !active
  const note = passwordNote(data.state)
  $('#joinPasswordNote').textContent = note ?? ''
  $('#joinPasswordNote').hidden = !note
  $('#generalMode').textContent = `Mode: ${modeInfo(modeOf(data.settings)).name}`
  for (const button of $$<HTMLButtonElement>('#settings > .actions button')) button.disabled = !!busy
  if (isBusy(data.state.status)) $<HTMLButtonElement>('#save').disabled = true
  $('#savingNote').textContent = savingNote(data.state.status)
  drawGame(data)
}
