// The Add a server window: the mode as pictures, the name, the port with its check as the host types, the
// players, and where the rules, bots and maps start from. Then the check before a server is deleted.
import { gameOfMode } from '../../shared/games.ts'
import type { GameMode } from '../../shared/modes.ts'
import type { FleetServer, ServerDraft } from '../../shared/types.ts'
import { goesToo } from '../admins-view.ts'
import { $, element, errorMessage } from '../dom.ts'
import { modeTiles, type ModeTiles } from '../mode-tiles.ts'
import { notify } from '../notify.ts'
import { closable, openWindow } from '../windows.ts'
import { fleetApi } from './api.ts'
import { current, type ListData, server as serverNow, setFleet } from './store.ts'
import { addBlock, freePort, modeName, modeSlots, newDraft, portCheck, sources } from './view.ts'

let tiles: ModeTiles | undefined
/** The host typed a name: picking another mode leaves it. */
let named = false
/** The host chose the number of players: picking another mode leaves it. */
let sized = false
/** The host typed a port: picking another mode leaves it. */
let ported = false
let saving = false
/** What the page does with a server that was just added. */
let added: (id: number) => void = () => undefined

const dialog = () => $<HTMLDialogElement>('#serverDialog')
const field = (id: string) => $<HTMLInputElement>('#' + id)
const source = () => $<HTMLSelectElement>('#newFrom')
const mode = (): GameMode => tiles?.value() ?? 'classic'

function draft(): ServerDraft {
  return {
    name: field('newName').value.trim(),
    mode: mode(),
    port: field('newPort').valueAsNumber,
    slots: field('newSlots').valueAsNumber
  }
}

function showError(message?: string): void {
  const node = $('#serverError')
  node.hidden = !message
  node.textContent = message ?? ''
}

/** The Start from choices for the chosen mode, keeping the host's pick while it's still there. */
function fillSources(data: ListData): void {
  const select = source()
  const kept = select.value
  select.replaceChildren(
    ...sources(mode(), data.fleet.servers).map(({ value, label }) => {
      const option = element('option', label)
      option.value = value
      return option
    })
  )
  select.value = [...select.options].some(option => option.value === kept) ? kept : ''
}

/** The port's check, the offer of a free one, and whether the window can be sent: run as the host types and as the
 * other servers change. */
function check(data: ListData): void {
  const result = portCheck(field('newPort').valueAsNumber, data.fleet, mode())
  const note = $('#portCheck')
  note.dataset.tone = result.tone
  note.textContent = result.text
  field('newPort').setAttribute('aria-invalid', String(result.tone === 'bad'))
  const fix = $<HTMLButtonElement>('#usePort')
  fix.hidden = result.fix === undefined
  if (result.fix !== undefined) {
    fix.textContent = `Use ${result.fix}`
    fix.dataset.port = String(result.fix)
  }
  const blocked = addBlock(data.fleet)
  if (blocked) showError(blocked)
  $<HTMLButtonElement>('#serverSubmit').disabled = saving || result.tone === 'bad' || !!blocked
}

/** Opens the window for a new server, or for a copy of `from`. */
export function openAdd(from?: FleetServer): void {
  const data = current()
  const values = newDraft(data.fleet, from)
  named = !!from
  sized = !!from
  ported = false
  saving = false
  $('#serverDialogTitle').textContent = from ? `Duplicate ${from.name}` : 'Add a server'
  tiles?.set(values.mode)
  field('newName').value = values.name
  field('newPort').value = String(values.port)
  field('newSlots').value = String(values.slots)
  fillSources(data)
  source().value = from ? String(from.id) : ''
  showError()
  check(data)
  openWindow(dialog())
  field('newName').focus()
}

async function submit(): Promise<void> {
  if (saving) return
  const values = draft()
  const before = new Set(current().fleet.servers.map(server => server.id))
  saving = true
  check(current())
  try {
    const from = source().value
    const fleet = await fleetApi().add({ ...values, from: from ? Number(from) : null })
    setFleet(fleet)
    dialog().close()
    notify(`${values.name} added`)
    const fresh = fleet.servers.find(server => !before.has(server.id))
    if (fresh) added(fresh.id)
  } catch (error) {
    showError(errorMessage(error))
  } finally {
    saving = false
    check(current())
  }
}

/** The check before a server goes, with its folder. */
export function confirmDelete(server: FleetServer): void {
  const box = $<HTMLDialogElement>('#deleteDialog')
  box.dataset.id = String(server.id)
  $('#deleteTitle').textContent = `Delete ${server.name}?`
  $('#deleteText').textContent = `${server.name} and its folder go, and port ${server.port} is free again.`
  $('#deleteToo').textContent = `${goesToo(gameOfMode(server.mode))} The game files stay, for the other servers.`
  box.returnValue = ''
  box.showModal()
}

async function remove(id: number): Promise<void> {
  const name = serverNow(id)?.name ?? 'The server'
  try {
    setFleet(await fleetApi().remove(id))
    notify(`${name} deleted`)
  } catch (error) {
    notify(errorMessage(error))
  }
}

export function init(onAdded: (id: number) => void): void {
  added = onAdded
  closable(dialog())
  tiles = modeTiles($('#addTiles'), picked => {
    const data = current()
    // A name the host didn't type follows the mode: "Nostalgia War3FT" for a War3FT server.
    if (!named) field('newName').value = modeName(picked, data.fleet.servers)
    // So do the players: each game has its own usual number.
    if (!sized) field('newSlots').value = String(modeSlots(picked))
    // On the desktop each game has its own usual port too.
    if (!ported) field('newPort').value = String(freePort(data.fleet, picked) ?? '')
    fillSources(data)
    check(data)
  })
  $('#serverForm').addEventListener('submit', event => {
    event.preventDefault()
    void submit()
  })
  field('newPort').addEventListener('input', () => {
    ported = true
    check(current())
  })
  $('#usePort').addEventListener('click', () => {
    field('newPort').value = $('#usePort').dataset.port ?? ''
    check(current())
    field('newPort').focus()
  })
  field('newName').addEventListener('input', () => {
    named = true
  })
  field('newSlots').addEventListener('input', () => {
    sized = true
  })
  const confirm = $<HTMLDialogElement>('#deleteDialog')
  closable(confirm)
  confirm.addEventListener('close', () => {
    if (confirm.returnValue === 'delete') void remove(Number(confirm.dataset.id))
  })
}

/** Keeps an open window in step with the list: another server's port taken or freed. */
export function render(data: ListData): void {
  if (!dialog().open || saving) return
  fillSources(data)
  check(data)
}
