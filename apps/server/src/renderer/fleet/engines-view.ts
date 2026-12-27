// What the desktop app's Game files page says of each game's engine, which every server has a copy of. Kept free of the
// DOM so the rules are unit tested (tests/files-view.test.ts).
import type { Game } from '../../shared/games.ts'
import type { GameEngines } from '../../shared/types.ts'

export type EnginesView = { text: string; button?: { label: string; disabled: boolean } }

/** `count` is how many servers of the game there are, and `asked` says the page waits for an install it asked for. */
export function enginesView(
  { name, files }: Pick<Game, 'name' | 'files'>,
  { missing, outdated, waiting, installing }: GameEngines,
  { count, asked = false }: { count: number; asked?: boolean }
): EnginesView {
  if (!count) return { text: `Comes with your first ${name} server.` }
  if (installing || asked)
    return {
      text: 'Downloading and verifying files…',
      button: { label: missing ? 'Installing…' : 'Updating…', disabled: true }
    }
  if (missing)
    return {
      text: 'Downloaded from GitHub and checked for you.',
      button: { label: 'Install engine', disabled: false }
    }
  if (!outdated) return { text: files.engine }
  const stuck = waiting === outdated
  return {
    text: stuck
      ? `An update is ready. Stop the ${waiting === 1 ? 'server' : 'servers'} to install it.`
      : 'An update is ready. Your settings, admins and plugins stay.',
    button: { label: 'Update engine', disabled: stuck }
  }
}
