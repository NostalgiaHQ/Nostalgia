// What the Game files page says of each game's files, and what the host can do about them. Kept free of the
// DOM so the rules are unit tested (tests/files-view.test.ts).
import type { Game } from '../../shared/games.ts'
import type { FleetServer, Progress, SharedFiles, SteamState } from '../../shared/types.ts'
import { downloadLabel, downloadShare } from '../view.ts'

/**
 * What a button of a game's row does: its own files, the folder they are in, its full version, that version's patch, an
 * end to an upload, or an end to the sign-in to Steam or the download from there.
 */
export type FilesAction = 'download' | 'folder' | 'full' | 'patch' | 'stop' | 'steamStop'

export type FilesButton = { action: FilesAction; label: string }

export type GameDataView = {
  tone: 'ok' | 'busy' | 'missing' | 'bad'
  text: string
  /** The row's buttons, the one that matters most last. */
  buttons: FilesButton[]
  /** The share done, 0 to 100, of what is on its way. */
  share?: number
}

/** What this page knows beyond the container's own news: what it asked for, what it uploads, and what went wrong. */
export type PageFiles = {
  /** The page asked for a download and has no answer yet. */
  asked?: boolean
  /** How far the download is, once that is known. */
  progress?: Progress
  /** How far this page's upload of the main file is. */
  upload?: Progress
  /** Why the last file or download was refused, until the next try. */
  problem?: string
}

const busy = (starting: string, progress?: Progress): GameDataView => ({
  tone: 'busy',
  text: progress ? downloadLabel(progress) : starting,
  buttons: [],
  share: progress ? downloadShare(progress) : 0
})

/** A game's row while its full version comes from Steam, or undefined while nothing does. */
function steamRow(steam: SteamState | undefined, progress?: Progress): GameDataView | undefined {
  const stop: FilesButton = { action: 'steamStop', label: 'Stop' }
  if (!steam || steam.step === 'idle') return undefined
  if (steam.step === 'checking') return { tone: 'busy', text: 'Checking the files…', buttons: [], share: 100 }
  if (steam.step === 'downloading') return { ...busy('Starting the download…', progress), buttons: [stop] }
  return {
    tone: 'busy',
    text: 'Waiting for the sign-in to Steam.',
    buttons: [stop, { action: 'full', label: 'Go on' }]
  }
}

/** The row of a game's own files: here for every server of the game, on their way, or missing. */
export function gameDataView(
  { name, files }: Pick<Game, 'name' | 'files'>,
  { found, steam, downloading, folder, fullGame, chosen }: SharedFiles,
  { asked, progress, upload, problem }: PageFiles = {}
): GameDataView {
  const { full, download } = files
  if (upload) return { ...busy('', upload), buttons: [{ action: 'stop', label: 'Stop' }] }
  if (full && fullGame?.busy) return busy(full.patch.starting, progress)
  const fromSteam = steamRow(fullGame?.steam, progress)
  if (fromSteam) return fromSteam
  if (downloading || (asked && !found)) return busy(download.starting, progress)
  const wrong = problem ?? (fullGame?.steam?.step === 'idle' ? fullGame.steam.problem : undefined)
  const said = (view: GameDataView): GameDataView => (wrong ? { ...view, tone: 'bad', text: wrong } : view)
  if (full && fullGame) {
    const get: FilesButton = { action: 'full', label: wrong ? 'Try again' : full.label }
    if (fullGame.step === 'done') return { tone: 'ok', text: full.complete, buttons: [] }
    if (fullGame.step === 'patch')
      return said({
        tone: 'missing',
        text: full.patch.text,
        buttons: [{ action: 'patch', label: full.patch.label }]
      })
    if (found) return said({ tone: 'ok', text: full.without, buttons: [get] })
    const free: FilesButton[] = steam ? [{ action: 'download', label: download.label }] : []
    return said({ tone: 'missing', text: download.text, buttons: [get, ...free] })
  }
  if (chosen && !steam)
    return found
      ? { tone: 'ok', text: folder, buttons: [{ action: 'folder', label: 'Change folder' }] }
      : { tone: 'missing', text: `Choose ${files.own}.`, buttons: [{ action: 'folder', label: 'Choose folder' }] }
  if (found) return { tone: 'ok', text: `Installed. Every ${name} server uses them.`, buttons: [] }
  return steam
    ? said({ tone: 'missing', text: download.text, buttons: [{ action: 'download', label: download.label }] })
    : { tone: 'missing', text: `Mount ${files.own} at ${folder}, then reload.`, buttons: [] }
}

export type RestartView = { title: string; text: string; button: string }

/** The servers of a game that started before its full version arrived, or undefined when there are none. */
export function restartView(
  { id, files }: Pick<Game, 'id' | 'files'>,
  servers: readonly Pick<FleetServer, 'game' | 'stale' | 'players'>[]
): RestartView | undefined {
  const { full } = files
  const stale = servers.filter(server => server.game === id && server.stale)
  if (!full || !stale.length) return undefined
  const one = stale.length === 1
  const players = stale.reduce((sum, server) => sum + server.players, 0)
  const playing = players
    ? ` ${players} ${players === 1 ? 'player is' : 'players are'} on ${one ? 'it' : 'them'} now.`
    : ''
  return {
    title: one ? `1 server still runs ${full.before}` : `${stale.length} servers still run ${full.before}`,
    text: `${one ? 'It switches' : 'They switch'} to ${full.after} when ${one ? 'it restarts' : 'they restart'}.${playing}`,
    button: one ? 'Restart it' : stale.length === 2 ? 'Restart both' : `Restart all ${stale.length}`
  }
}
