// Wolfenstein: Enemy Territory's chat. The server prints each message twice: for its log, as
//
//   say: ^7Rasa^7: ^2hello
//
// and once more as players read it, without the first word. The first is read here. A message can't start a line of its
// own: the server takes line breaks out of it, and what else Unicode has for one ends no line here (main/console.ts,
// readLines). A name can look like another one with a message after it, so the writer is looked for among those who are
// on (lines.ts).
import type { ChatTeam } from '../../shared/types.ts'
import { type ChatNews, plainText } from '../chat.ts'
import type { GameRun } from '../driver.ts'
import { plainName } from '../idtech3/query.ts'
import type { Client, Clients, Roster } from './lines.ts'

export { say } from '../idtech3/say.ts'

/**
 * The server prints nothing when its console says something, so the page shows what the host wrote as it is sent
 * (GameChat's `silent`).
 */
export const silent = true

/** Each way to say something, with the colour its text has. All but the first are for the writer's team or fireteam. */
const MESSAGE = /^say(teamnl|team|buddy)?: \^7([^]*)$/
const COLOURS: Readonly<Record<string, string>> = { '': '2', team: '5', teamnl: '5', buddy: '3' }
/** Players read this many bytes of a message, and the log has all of it. */
const LONGEST = 149
/** Printed as the server loads a map, and not when a match starts again on the same one. */
export const NEW_MAP = '----- Server Initialization ----'

/** The game writes a letter outside ASCII, and % ; ", as \u{269}: by its number, in decimal digits. */
const LETTER = /\\u\{(\d{1,7})\}/g
const letters = (text: string): string =>
  text.replace(LETTER, (_, number: string) => {
    const code = Number(number)
    return code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
  })

/** Text without the game's colours and what could disguise it. The game's colours are a caret and any character. */
const shown = (text: string): string => plainText(plainName(text))

/** Who wrote `said`, a name with a message after it: of those whose name fits, the one with the longest. */
function writerOf(clients: Clients, said: string, between: string): Client | undefined {
  const fits = [...clients.values()].filter(({ name }) => said.startsWith(name + between))
  const longest = Math.max(...fits.map(({ name }) => name.length))
  const named = fits.filter(({ name }) => name.length === longest)
  // Several can have the same name: a person's message must show even if a bot shares it.
  return named.find(({ bot }) => !bot) ?? named[0]
}

export function heard({ notes }: Pick<GameRun<never, Roster>, 'notes'>, line: string): ChatNews | undefined {
  if (line === NEW_MAP) return 'map'
  const [, to = '', said] = MESSAGE.exec(line) ?? []
  if (said === undefined) return
  const between = `^7: ^${COLOURS[to]}`
  const writer = writerOf(notes.clients, said, between)
  const end = writer?.name.length ?? said.indexOf(between)
  if (end < 0 || writer?.bot) return
  const text = shown(
    letters(
      Buffer.from(said.slice(end + between.length))
        .subarray(0, LONGEST)
        .toString()
    )
  )
  if (!text) return
  const side: ChatTeam | undefined = writer?.side
  return {
    from: 'player',
    name: shown(said.slice(0, end)) || 'UnnamedPlayer',
    text,
    ...(to ? { team: side ?? 'own' } : {}),
    ...(side === 'SPEC' ? { mark: 'watching' as const } : {})
  }
}
