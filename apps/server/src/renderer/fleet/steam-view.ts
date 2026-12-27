// What the sign-in to Steam shows in the container's Game files page (design/quake3-full-game.html). Kept free of the
// DOM so the rules are unit tested (tests/steam-view.test.ts).
import type { SteamState } from '../../shared/types.ts'

/** How the host chose to sign in. */
export type SteamWay = 'qr' | 'password'

export type SteamView = {
  /** The part that shows: the code to scan, the name and password, a Steam Guard code, or only what is said. */
  part: SteamWay | 'guard' | 'wait'
  /** One line on where the sign-in is. */
  text: string
  bad: boolean
  /** The rows of the QR code, once Steam gave one. */
  rows?: string[]
  /** The sign-in ended: another code can be asked for. */
  again: boolean
}

const view = (part: SteamView['part'], text: string, more: Partial<SteamView> = {}): SteamView => ({
  part,
  text,
  bad: false,
  again: false,
  ...more
})

/**
 * The sign-in's view, or undefined once the download runs and the game's row says the rest. `asking` says this page has
 * asked for a sign-in and has no answer yet.
 */
export function steamView(steam: SteamState, way: SteamWay, asking = false): SteamView | undefined {
  switch (steam.step) {
    case 'idle':
      // What the last sign-in said is over as soon as a new one is asked for.
      if (steam.problem && !asking) return view(way, steam.problem, { bad: true, again: way === 'qr' })
      if (way === 'password') return view('password', '')
      // Another page may have stopped it.
      return asking ? view('qr', 'Asking Steam for a code…') : view('qr', 'The sign-in was stopped.', { again: true })
    case 'starting':
      return way === 'qr' ? view('qr', 'Asking Steam for a code…') : view('wait', 'Signing in to Steam…')
    case 'qr':
      return view('qr', 'Waiting for your phone…', { rows: steam.rows })
    case 'confirm':
      return view('wait', 'Approve the sign-in in the Steam app on your phone.')
    case 'code': {
      const where = steam.from === 'email' ? 'Steam sent you an email with a code.' : 'Open the Steam app for its code.'
      return view('guard', steam.wrong ? `That code wasn’t right. ${where}` : where, { bad: steam.wrong })
    }
    default:
      return undefined
  }
}

/** How a page came by the sign-in it opens on: another page, or this one before a reload, may have started it. */
export const wayOf = ({ step }: SteamState): SteamWay | undefined =>
  step === 'qr' ? 'qr' : step === 'code' || step === 'confirm' ? 'password' : undefined

/** The dark squares of a QR code as the path of an SVG whose view box has a unit for each square. */
export const qrPath = (rows: readonly string[]): string =>
  rows
    .flatMap((row, y) =>
      Array.from(row.matchAll(/1+/g), run => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`)
    )
    .join('')

/** The light squares a scanner needs around a code. */
export const QUIET = 4
