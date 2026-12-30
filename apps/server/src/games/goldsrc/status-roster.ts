// The players of a GoldSrc server with a join password. Xash3D doesn't tell a query who is playing while it has one, so
// the server's console is asked instead: its `status` command lists them. A host who types the command still sees its
// answer; the ones Nostalgia Server asks for stay out of the log.
import type { CommonSettings, Player } from '../../shared/types.ts'
import type { GameRun } from '../driver.ts'

/** What a game remembers of the answers while a server runs. */
export type StatusNotes = {
  status?: {
    /** When the console was asked, until it has answered. */
    asked?: number
    /** The players of the answer coming in now. */
    coming?: Player[]
    /** Those of the last whole one. */
    players?: Player[]
  }
}

type StatusRun = GameRun<CommonSettings, StatusNotes>

/** A question that got no answer by then (the server was changing its map) is asked again. */
const LOST_MS = 6000

/** `# 1   "Ann" 12 STEAM_ID 3 01:05   24    0 192.0.2.7:27005`; a name may hold quotes and spaces. */
const ROW = /^#\s*\d+\s+"(.*)"\s+\d+\s+\S.*?\s(-?\d+)\s+(?:(\d+):)?(\d+):(\d\d)\s+-?\d+\s+-?\d+(?:\s\S+)?$/

export function parseRow(line: string): Player | undefined {
  const [, name, score, hours = '0', minutes, seconds] = ROW.exec(line) ?? []
  if (name === undefined) return undefined
  return { name, score: Number(score), seconds: Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) }
}

/** Asks the console who is playing, and returns the players of its last answer. Without a password there's no need. */
export function statusRoster(run: StatusRun, now = Date.now()): Player[] | undefined {
  if (!run.settings.joinPassword || !run.link) {
    run.notes.status = undefined
    return undefined
  }
  const status = (run.notes.status ??= {})
  if (status.asked === undefined || now - status.asked > LOST_MS) {
    status.asked = now
    status.coming = undefined
    run.link.send('status')
  }
  return status.players
}

/** Takes in a console line. True for one of an answer Nostalgia Server asked for. */
export function heardStatus({ notes }: StatusRun, line: string): boolean {
  const { status } = notes
  if (status?.asked === undefined) return false
  // The Windows engine notes each command it gets.
  if (line.endsWith('XRcon command: status')) return true
  if (!status.coming) {
    if (!line.startsWith('hostname:')) return false
    status.coming = []
    return true
  }
  const player = parseRow(line)
  if (player) status.coming.push(player)
  if (/^\d+ users$/.test(line)) {
    status.players = status.coming
    status.asked = undefined
    status.coming = undefined
  }
  return true
}
