// The first run (design/server-glass.html, First start): a window that brings in the engine and the game's files, then
// opens the page. The desktop app installs the engine and asks for the folder; the Docker image brings its engine, and
// downloads the files with SteamCMD where it can.
import { GAMES, type Section } from '../../shared/games.ts'
import { $, on } from '../dom.ts'
import { chooseFolder, installEngine } from '../downloads.ts'
import { askLicence } from '../licence.ts'
import { notify } from '../notify.ts'
import { setupView, showSetup } from '../setup-view.ts'
import { type AppData, apply, current, currentProgress } from '../store.ts'
import { downloadShare } from '../view.ts'
import { openWindow } from '../windows.ts'

const api = () => window.nostalgia
const dialog = () => $<HTMLDialogElement>('#setup')
let busy: 'engine' | 'game' | undefined
let couldOpen = false

export function open(): void {
  openWindow(dialog())
  render(current())
  focus()
}

/** Runs a step, with its button away while it runs. */
const step = (kind: 'engine' | 'game', task: () => Promise<unknown>) => async () => {
  if (busy) return
  busy = kind
  render(current())
  try {
    await task()
  } finally {
    busy = undefined
    render(current())
    focus()
  }
}

export function init(data: AppData): void {
  on('#setupInstall', 'click', step('engine', installEngine), notify)
  on('#setupBrowse', 'click', step('game', chooseFolder), notify)
  on(
    '#setupDownload',
    'click',
    async () => {
      const accepted = await askLicence(GAMES[current().game].files.download)
      if (accepted) await step('game', async () => apply(await api().downloadGame(accepted.licence)))()
    },
    notify
  )
  for (const id of ['#setupOpen', '#setupSkip']) $(id).addEventListener('click', () => dialog().close())
  if (showSetup(data)) open()
}

/** Focus stays on the window's next action that can be pressed. */
function focus(): void {
  if (!dialog().open) return
  const active = document.activeElement
  if (active instanceof HTMLButtonElement && dialog().contains(active) && !active.disabled && active.checkVisibility())
    return
  const next = ['#setupInstall', '#setupDownload', '#setupBrowse', '#setupOpen']
    .map(id => $<HTMLButtonElement>(id))
    .find(button => button.checkVisibility() && !button.disabled)
  ;(next ?? $('#setupSkip')).focus()
}

export function render(data: AppData): void {
  if (!dialog().open) return
  const progress = currentProgress()
  const game = GAMES[data.game]
  const view = setupView(
    { ...data, folder: data.settings.folder, files: game.files },
    { web: api().web, progress, busy }
  )
  $('#setupEngineName').textContent = (game.sections as readonly Section[]).includes('plugins')
    ? 'Engine and plugins'
    : 'Engine'
  $('#setupGameName').textContent = `${game.name} files`
  $('#setupDownload').textContent = game.files.download.label
  $('#setupEngine').classList.toggle('ready', view.engineDone)
  $('#setupEngineNote').textContent = view.engineNote
  const install = $<HTMLButtonElement>('#setupInstall')
  install.hidden = !view.install
  install.disabled = !!busy
  $('#setupGame').classList.toggle('ready', view.gameDone)
  $('#setupNote').textContent = view.note
  $('#setupBar').hidden = !progress
  $('#setupBar i').style.width = (progress ? downloadShare(progress) : 0) + '%'
  $('#setupDownload').hidden = !view.download
  const browse = $<HTMLButtonElement>('#setupBrowse')
  browse.hidden = !view.browse
  browse.disabled = !!busy
  $<HTMLButtonElement>('#setupOpen').disabled = !view.canOpen
  $('#setupSkip').hidden = view.canOpen
  // The files just arrived, from this page's download or another's: the way on is Open.
  if (view.canOpen && !couldOpen) $('#setupOpen').focus()
  couldOpen = view.canOpen
}
