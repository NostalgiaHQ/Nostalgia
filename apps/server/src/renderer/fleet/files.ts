// Game files in the settings window (design/quake3-full-game.html): a row for each game, with the download of its own
// files or the folder the host has them in, and for a game whose full version the host brings, its way in: from Steam (steam.ts) or as an upload of
// its main file, then its free patch.
import { type Game, type GameId, GAMES } from '../../shared/games.ts'
import { $, element, errorMessage, on } from '../dom.ts'
import { askLicence } from '../licence.ts'
import { renderPack } from '../map-pack-view.ts'
import { notify } from '../notify.ts'
import { fleetApi } from './api.ts'
import { type FilesAction, gameDataView, restartView } from './files-view.ts'
import * as steam from './steam.ts'
import { current, type ListData, setFiles, setFleet } from './store.ts'
import { sendFile, uploadId } from './upload.ts'

const gameOf = (id: GameId): Game => GAMES[id] as Game

type Row = { root: HTMLElement; text: HTMLElement; bar: HTMLElement; buttons: HTMLElement }

/** Each game's row: its name, the state of its files, and what the host can do about them. */
const rows = new Map<GameId, Row>()
let upload: { game: GameId; id: string; abort: AbortController } | undefined
/** The game whose full version the page is showing how to get, in place of the rows. */
let shown: GameId | undefined
/** What of that shows: the two sources, or the sign-in to Steam. */
let signing = false
/** The game this page signed in to Steam for: its patch is offered as the main file arrives. */
let awaited: GameId | undefined

async function download(game: GameId): Promise<void> {
  const accepted = await askLicence(gameOf(game).files.download)
  if (!accepted) return
  setFiles(game, { asked: true })
  try {
    setFleet(await fleetApi().downloadGame({ game, ...accepted }))
    setFiles(game, {})
  } catch (error) {
    setFiles(game, {})
    notify(errorMessage(error))
  }
}

async function patch(game: GameId): Promise<void> {
  const { full } = gameOf(game).files
  const accepted = full && (await askLicence(full.patch))
  if (!accepted) return
  setFiles(game, {})
  try {
    setFleet(await fleetApi().patchGame({ game, ...accepted }))
  } catch (error) {
    setFiles(game, { problem: errorMessage(error) })
  }
}

/** Sends the main file, then goes on to the patch where that is still missing. */
async function send(game: GameId, file: File): Promise<void> {
  const id = uploadId()
  const abort = new AbortController()
  const told = (done: number) => setFiles(game, { upload: { stage: 'uploading', done, total: file.size } })
  upload = { game, id, abort }
  told(0)
  try {
    await sendFile(id, file, {
      send: part => fleetApi().upload(game, part, abort.signal),
      progress: told,
      signal: abort.signal
    })
    setFleet(await fleetApi().servers())
    setFiles(game, {})
  } catch (error) {
    if (abort.signal.aborted) {
      setFiles(game, {})
      setFleet(await fleetApi().cancelUpload(game, id))
      return
    }
    setFiles(game, { problem: errorMessage(error) })
    return
  } finally {
    upload = undefined
  }
  if (step(game) === 'patch') await patch(game)
}

const fullGame = (game: GameId) => current().fleet.gameData[game].fullGame
const step = (game: GameId) => fullGame(game)?.step

/** Shows how to get a game's full version in place of the rows, or the rows again, with the focus on what was pressed. */
function show(game?: GameId): void {
  const left = shown
  shown = game
  signing = false
  steam.shut()
  $('#filesList').hidden = !!game
  $('#fullGame').hidden = !game
  $('#steam').hidden = true
  if (!game) {
    if (left) rows.get(left)?.buttons.querySelector<HTMLElement>('button:last-child')?.focus()
    return
  }
  const { full } = gameOf(game).files
  if (!full) return
  $('#fullGameTitle').textContent = full.label
  $('#fullGameNeeds').textContent = full.needs
  $('#fullGameFile').textContent = `Choose ${full.file.name}`
  $('#fullGameWhere').textContent = full.file.where
  $('#steamGame').textContent = gameOf(game).name
  $('#fullGameSteamText').textContent = full.steam
  const state = fullGame(game)?.steam
  $('#fullGameSteam').hidden = !state
  // The first source stands out.
  $('#fullGameFile').classList.toggle('primary', !state)
  if (state && state.step !== 'idle') return signIn(game)
  $(state ? '#fullGameUseSteam' : '#fullGameFile').focus()
}

/** Shows the sign-in to Steam in place of the sources, and starts one unless it is going on. */
function signIn(game: GameId): void {
  const state = fullGame(game)?.steam
  if (!state) return
  signing = true
  awaited = game
  $('#fullGame').hidden = true
  $('#steam').hidden = false
  steam.open(game, state)
  $('#steamBack').focus()
}

/** Back from the sign-in to the sources, which ends it. */
async function signedOut(game: GameId): Promise<void> {
  awaited = undefined
  signing = false
  await steam.stop(game)
  if (shown === game) show(game)
}

const ACTIONS: Readonly<Record<FilesAction, (game: GameId) => unknown>> = {
  download,
  patch,
  full: show,
  steamStop: steam.stop,
  stop: () => upload?.abort.abort(),
  // The answer comes once the host has chosen, or closed the choice.
  folder: async game => setFleet(await fleetApi().chooseFolder(game))
}

function row(id: GameId): Row {
  const root = element('div', undefined, 'setting')
  const words = element('span', gameOf(id).name, 'name')
  const text = element('small')
  text.setAttribute('role', 'status')
  const bar = element('span', undefined, 'bar')
  bar.hidden = true
  bar.append(element('i'))
  words.append(text, bar)
  const buttons = element('span', undefined, 'pair')
  buttons.addEventListener('click', event => {
    const pressed = (event.target as HTMLElement).closest<HTMLElement>('[data-action]')
    if (!pressed) return
    Promise.resolve(ACTIONS[pressed.dataset.action as FilesAction](id)).catch(error => notify(errorMessage(error)))
  })
  root.append(words, buttons)
  return { root, text, bar, buttons }
}

/** Restarts a game's servers that still run on its older files. Its row in #staleRows. */
function restartRow(id: GameId): HTMLElement {
  const root = element('div', undefined, 'setting')
  const words = element('span', undefined, 'name')
  words.append(element('span'), element('small'))
  const button = element('button', undefined, 'btn primary')
  button.type = 'button'
  button.addEventListener('click', async () => {
    button.disabled = true
    try {
      setFleet(await fleetApi().restartStale(id))
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      button.disabled = false
    }
  })
  root.append(words, button)
  return root
}

const restarts = new Map<GameId, HTMLElement>()

function renderRestarts({ fleet }: ListData): void {
  let any = false
  for (const [id, root] of restarts) {
    const view = restartView(gameOf(id), fleet.servers)
    root.hidden = !view
    if (!view) continue
    any = true
    $('.name > span', root).textContent = view.title
    $('small', root).textContent = view.text
    $('button', root).textContent = view.button
  }
  $('#staleRows').hidden = !any
}

export function init(): void {
  for (const id of Object.keys(GAMES) as GameId[]) if (gameOf(id).files.full) restarts.set(id, restartRow(id))
  $('#staleRows').replaceChildren(...restarts.values())
  for (const id of Object.keys(GAMES) as GameId[]) rows.set(id, row(id))
  $('#gameDataRows').replaceChildren(...[...rows.values()].map(item => item.root))
  const input = $<HTMLInputElement>('#fullGameInput')
  $('#fullGameFile').addEventListener('click', () => input.click())
  input.addEventListener('change', () => {
    const file = input.files?.[0]
    const game = shown
    // Choosing the same file again has to count as a change.
    input.value = ''
    if (!file || !game) return
    show()
    void send(game, file).catch(error => notify(errorMessage(error)))
  })
  on(
    '#refreshMaps',
    'click',
    async () => {
      setFleet(await fleetApi().refreshMaps())
      notify('Map pack refreshed for all servers.')
    },
    notify
  )
  steam.init()
  $('#fullGameUseSteam').addEventListener('click', () => shown && signIn(shown))
  $('#steamBack').addEventListener('click', () => shown && void signedOut(shown))
  $('#fullGameBack').addEventListener('click', () => show())
  $('#appWindow').addEventListener('close', () => show())
  // Leaving the page would end the upload.
  window.addEventListener('beforeunload', event => {
    if (upload) event.preventDefault()
  })
}

export function render(data: ListData): void {
  const { fleet, progress, files } = data
  renderPack(fleet.mapPack)
  renderRestarts(data)
  // Another page may have brought the files meanwhile.
  if (shown && step(shown) !== 'none') show()
  const signingIn = signing && shown ? fullGame(shown)?.steam : undefined
  // The download has begun: the row tells the rest.
  if (signingIn && !steam.render(signingIn)) show()
  if (awaited && step(awaited) !== 'none') {
    const game = awaited
    awaited = undefined
    if (step(game) === 'patch') void patch(game).catch(error => notify(errorMessage(error)))
  }
  for (const [id, { root, text, bar, buttons }] of rows) {
    const view = gameDataView(gameOf(id), fleet.gameData[id], { ...files[id], progress: progress[id] })
    root.dataset.tone = view.tone
    text.textContent = view.text
    bar.hidden = view.share === undefined
    $('i', bar).style.width = `${view.share ?? 0}%`
    // The buttons are made again only as they change, so one in use keeps its focus while a download goes on.
    const made = view.buttons.map(({ action, label }) => `${action} ${label}`).join()
    if (buttons.dataset.made === made) continue
    buttons.dataset.made = made
    buttons.replaceChildren(
      ...view.buttons.map(({ action, label }, index) => {
        const last =
          index === view.buttons.length - 1 && action !== 'stop' && !(action === 'folder' && view.tone === 'ok')
        const button = element('button', label, last ? 'btn primary' : 'btn')
        button.type = 'button'
        button.dataset.action = action
        return button
      })
    )
  }
}
