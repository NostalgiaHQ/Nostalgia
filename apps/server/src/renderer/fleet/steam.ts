// The sign-in to Steam in the container's Game files page: a QR code first, a name and password second. What Steam asks
// and answers comes with the container's news (`fullGame.steam`); steam-view.ts says what of it shows.
import type { GameId } from '../../shared/games.ts'
import type { SteamState } from '../../shared/types.ts'
import { $, errorMessage } from '../dom.ts'
import { fleetApi } from './api.ts'
import { QUIET, qrPath, type SteamView, steamView, type SteamWay, wayOf } from './steam-view.ts'
import { setFleet } from './store.ts'

let game: GameId | undefined
let way: SteamWay = 'qr'
/** Why the container refused this page's last call, until the next. */
let refused = ''
let part: SteamView['part'] | undefined
/** The state shown last. */
let last: SteamState | undefined
/** A code was asked for, and the container hasn't answered yet. */
let asking = false

/** A password is only sent where nobody on the way can read it. The container refuses it elsewhere too. */
const safe = window.isSecureContext

/**
 * Makes a call. Its answer is only whether it was refused: the state comes with the container's news, which may already
 * be further on than the answer.
 */
async function send(call: Promise<unknown>): Promise<void> {
  refused = ''
  try {
    await call
  } catch (error) {
    refused = errorMessage(error)
    asking = false
    if (last) render(last)
  }
}

/** Asks for a QR code. */
function ask(id: GameId): Promise<void> {
  asking = true
  return send(fleetApi().steamQr(id))
}

/** Opens the sign-in for a game, on the one that is going on or with a new QR code. */
export function open(id: GameId, steam: SteamState): void {
  game = id
  refused = ''
  part = undefined
  way = wayOf(steam) ?? 'qr'
  if (steam.step === 'idle') void ask(id)
  render(steam)
}

/** The sign-in is no longer on the page. */
export function shut(): void {
  game = undefined
  last = undefined
  $<HTMLFormElement>('#steamAccount').reset()
  $<HTMLFormElement>('#steamGuard').reset()
}

/** Ends the sign-in, as the host turns back from it. Nothing comes after this answer, so it counts. */
export const stop = (id: GameId): Promise<void> => send(fleetApi().steamStop(id).then(setFleet))

async function choose(next: SteamWay): Promise<void> {
  if (!game) return
  way = next
  asking = way === 'qr'
  await stop(game)
  if (game && way === 'qr') await ask(game)
}

function draw(rows: readonly string[] | undefined): void {
  const svg = $('#steamCode')
  svg.toggleAttribute('data-waiting', !rows)
  if (!rows) return
  const side = rows.length + QUIET * 2
  svg.setAttribute('viewBox', `${-QUIET} ${-QUIET} ${side} ${side}`)
  $('path', svg).setAttribute('d', qrPath(rows))
}

/** Shows where the sign-in is. False once there is none to show. */
export function render(steam: SteamState): boolean {
  if (!game) return false
  if (last && last.step !== steam.step) refused = ''
  last = steam
  if (steam.step !== 'idle') asking = false
  const view = steamView(steam, way, asking)
  if (!view) return false
  const shown = { qr: '#steamQr', password: '#steamAccount', guard: '#steamGuard' }
  for (const [name, id] of Object.entries(shown)) $(id).hidden = name !== view.part
  const text = $('#steamSays')
  text.textContent = refused || view.text
  text.dataset.tone = refused || view.bad ? 'bad' : ''
  draw(view.rows)
  $('#steamAgain').hidden = !view.again && !(refused && way === 'qr')
  $('#steamByName').hidden = way === 'password' || !safe
  $('#steamUnsafe').hidden = way === 'password' || safe
  $('#steamByCode').hidden = way === 'qr'
  // The focus goes on with the host: to a new part's first field, from the button that is gone.
  if (part !== view.part) {
    const moved = part !== undefined
    part = view.part
    const field = part === 'password' ? '#steamName' : part === 'guard' ? '#steamGuardCode' : undefined
    if (field) $(field).focus()
    else if (moved) $('#steamBack').focus()
  }
  return true
}

export function init(): void {
  $('#steamAgain').addEventListener('click', () => void choose('qr'))
  $('#steamByCode').addEventListener('click', () => void choose('qr'))
  $('#steamByName').addEventListener('click', () => void choose('password'))
  $('#steamAccount').addEventListener('submit', event => {
    event.preventDefault()
    if (!game) return
    const [name, password, code] = ['#steamName', '#steamPassword', '#steamFirstCode'].map(
      id => $<HTMLInputElement>(id).value
    ) as [string, string, string]
    // Once: neither stays on the page.
    $<HTMLInputElement>('#steamPassword').value = ''
    $<HTMLInputElement>('#steamFirstCode').value = ''
    void send(fleetApi().steamPassword({ game, name, password, ...(code.trim() ? { code } : {}) }))
  })
  $('#steamGuard').addEventListener('submit', event => {
    event.preventDefault()
    const field = $<HTMLInputElement>('#steamGuardCode')
    if (game) void send(fleetApi().steamCode(game, field.value))
    field.value = ''
  })
}
