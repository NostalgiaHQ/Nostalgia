// Pure view logic for the first-run window, kept free of the DOM so it is unit tested (tests/renderer.test.ts).
import type { GameFiles } from '../shared/games.ts'
import type { GameData, Progress } from '../shared/types.ts'
import { downloadLabel } from './view.ts'

/** `files` are the words of the server's game for its engine and its own files. */
export type SetupData = {
  installed: boolean
  /** The engine is on its way, whoever asked for it. */
  installing?: boolean
  gameData: GameData
  folder: string
  files: GameFiles
}

export type SetupView = {
  engineDone: boolean
  engineNote: string
  /** The engine's Install button: the desktop app's, as the Docker image brings its own engine. */
  install: boolean
  gameDone: boolean
  note: string
  /** The game files' Download button, shown until a download starts or the files are there. */
  download: boolean
  /** The desktop app's Browse button. */
  browse: boolean
  canOpen: boolean
}

/** The window opens by itself while the server lacks what it needs, until the host opens the page or skips it. */
export const showSetup = ({ installed, gameData }: Pick<SetupData, 'installed' | 'gameData'>): boolean =>
  !installed || !gameData.found

/** What the window says and allows. `busy` is what this page is waiting for: the engine, or the game's files before
 * SteamCMD reports anything. */
export function setupView(
  { installed, installing = false, gameData, folder, files }: SetupData,
  { web, progress, busy }: { web: boolean; progress: Progress | null; busy?: 'engine' | 'game' }
): SetupView {
  return {
    engineDone: installed,
    engineNote: installed
      ? files.engine
      : web
        ? 'Missing from this image. Use an official Nostalgia Server image.'
        : busy === 'engine' || installing
          ? 'Downloading and verifying files…'
          : 'Downloaded from GitHub and checked for you.',
    install: !installed && !installing && !web,
    gameDone: gameData.found,
    note: gameNote(gameData, folder, files, web, progress, busy === 'game'),
    download: gameData.steam && !gameData.found && !(busy === 'game' || gameData.downloading || progress),
    // A game this host can download needs no folder of the host's own.
    browse: !web && !gameData.found && !gameData.steam,
    canOpen: installed && gameData.found
  }
}

function gameNote(
  gameData: GameData,
  folder: string,
  files: GameFiles,
  web: boolean,
  progress: Progress | null,
  busy: boolean
): string {
  if (gameData.found) return `Found in ${folder}.`
  const mount = `mount ${files.own} at ${folder} and reload`
  const running = busy || gameData.downloading || !!progress
  if (progress) return web ? `${downloadLabel(progress)} · or ${mount}.` : downloadLabel(progress)
  if (running) return files.download.starting
  if (!web) return gameData.steam ? files.download.text : `Choose ${files.own}.`
  return gameData.steam ? `${files.download.text} Or ${mount}.` : `This image can't download it: ${mount}.`
}
