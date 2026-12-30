// Quake III Arena's chat. The dedicated server prints each message twice, one line after the other: as its log has it,
// `say: name: text`, and as players see it, with a character no name can have (\x19) right after the name. The second says
// where the name ends, and only both together count, so no name and no text can pass for another player's line.
import type { ChatTeam } from '../../shared/types.ts'
import { type ChatNews, plainText } from '../chat.ts'
import type { GameRun } from '../driver.ts'
import type { Quake3Settings } from './settings.ts'

/** Someone on the server, as the game last said. */
export type Client = { name: string; bot: boolean; side: ChatTeam | undefined }

/** What the chat remembers of a run. */
export type ChatNotes = {
  /** Who is on, by slot. The game says it as they join, change their name or change teams. */
  clients: Map<number, Client>
  /** The line before this one, when it was a message's first. */
  said?: string
}

/** The game's `team_t`, for those a message can go to. */
const SIDES: Readonly<Record<string, ChatTeam>> = { 1: 'red', 2: 'blue', 3: 'SPEC' }

const CLIENT = /^ClientUserinfoChanged: (\d+) n\\([^\\]*)\\t\\(\d+)\\(.*)$/
const LEFT = /^ClientDisconnect: (\d+)$/
/** Printed as the game's code starts: on each new map, and as a map starts again. */
const STARTS = '------- Game Initialization -------'
// oxlint-disable-next-line no-control-regex -- the game's own mark
const EVERYONE = /^([^\x19]*)\x19: ([^]*)$/
// oxlint-disable-next-line no-control-regex -- the same
const TEAM = /^\x19\(([^\x19]*)\x19\)(?: \([^)]*\))?\x19: ([^]*)$/
const SERVER = /^console: ([^]*)$/

/** Who has this name. Several can: a person's message must show even if a bot shares the name. */
function whoIs(clients: ReadonlyMap<number, Client>, name: string): Client | undefined {
  const named = [...clients.values()].filter(client => client.name === name)
  return named.find(client => !client.bot) ?? named[0]
}

export function heard({ notes }: GameRun<Quake3Settings, ChatNotes>, line: string): ChatNews | undefined {
  const first = notes.said
  notes.said = undefined
  if (line.startsWith('say: ') || line.startsWith('sayteam: ')) {
    notes.said = line
    // It is a message's second line too when its writer is called "say: …".
    if (!first) return
  }
  const [, everyone, words] = EVERYONE.exec(line) ?? []
  const [, mate, plan] = TEAM.exec(line) ?? []
  const name = everyone || mate
  if (first && name) {
    // The second line may be cut shorter.
    const text = words ?? plan ?? ''
    if (!first.startsWith(`${mate ? 'sayteam' : 'say'}: ${name}: ${text}`)) return
    notes.said = undefined
    const client = whoIs(notes.clients, name)
    const shown = plainText(text)
    if (client?.bot || !shown) return
    return {
      from: 'player',
      name: plainText(name) || 'UnnamedPlayer',
      text: shown,
      ...(mate ? { team: client?.side ?? 'own' } : {}),
      ...(client?.side === 'SPEC' ? { mark: 'watching' as const } : {})
    }
  }
  if (line === STARTS) return 'map'
  const [, slot, called = '', side = '', rest = ''] = CLIENT.exec(line) ?? []
  // Only a bot's line has its skill.
  if (slot) notes.clients.set(Number(slot), { name: called, side: SIDES[side], bot: /\\skill\\/.test('\\' + rest) })
  const left = LEFT.exec(line)
  if (left) notes.clients.delete(Number(left[1]))
  const own = plainText(SERVER.exec(line)?.[1] ?? '')
  return own ? { from: 'server', name: '', text: own } : undefined
}

/**
 * The console line that says `text` to everyone. The game's letters are ASCII: accents come off, and what is left of the
 * others is a question mark.
 */
export function say(_run: unknown, text: string): string {
  const plain = text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[“”„"]/g, "'")
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7e]+/g, '?')
  return `say "${plain}"`
}
