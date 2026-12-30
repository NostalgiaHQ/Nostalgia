// The chat of a GoldSrc game. The console prints a player's name and words as they are, so a name or a message could
// pass for someone else's line there. The engine's log says who wrote with their user ID, and it comes one packet a line
// (main/game-log.ts): nothing a player types makes a line of its own.
import type { ChatTeam } from '../../shared/types.ts'
import { type ChatNews, plainText } from '../chat.ts'
import type { PluginRun } from './plugin-run.ts'

/** The teams the games' logs name. A player in no team has their user ID there, or nothing. */
const TEAMS: Readonly<Record<string, ChatTeam>> = {
  TERRORIST: 'T',
  CT: 'CT',
  SPECTATOR: 'SPEC',
  hgrunt: 'hgrunt',
  scientist: 'scientist',
  blue: 'blue',
  red: 'red',
  Allies: 'Allies',
  Axis: 'Axis'
}

/** "name<user ID><unique ID><team>" say "text", then (dead) where the game says so. */
const SAID = /^"([^"]*)<\d+><([^<>"]*)><([^<>"]*)>" (say|say_team) "([^]*)"( \(dead\))?$/
/** The same start inside a message: whoever wrote it may have put it in their name, so nobody can tell who it is. */
const START = /<\d+><[^<>"]*><[^<>"]*>" say(?:_team)? "/
const SERVER = /^Server say: "([^]*)"$/
const MAP = /^Loading map "/

/** What a line of the engine's log says of the chat. `everyone`: this server's team messages go to all. */
export function readLog(line: string, everyone = false): ChatNews | undefined {
  if (MAP.test(line)) return 'map'
  const own = SERVER.exec(line)
  if (own) {
    const text = plainText(own[1] ?? '')
    return text ? { from: 'server', name: '', text } : undefined
  }
  const [, name = '', id = '', side = '', how, words = '', dead] = SAID.exec(line) ?? []
  if (!how || /^(ID_)?BOT$/.test(id) || START.test(words)) return
  const text = plainText(words)
  if (!text) return
  const team = TEAMS[side]
  return {
    from: 'player',
    name: plainText(name) || 'unnamed',
    text,
    ...(how === 'say_team' && !everyone ? { team: team ?? 'own' } : {}),
    ...(dead ? { mark: 'dead' as const } : team === 'SPEC' ? { mark: 'watching' as const } : {})
  }
}

export const logTo = (port: number): string => `logaddress 127.0.0.1 ${port}`

/** The most a message may have, in bytes: what the admin plugin takes (OA_SAY_LEN in nostalgia_admin.inc). */
export const SAY_BYTES = 160

/**
 * The console line that says `text` to everyone. The admin plugin says it in the chat. Without plugins it is the engine's
 * own `say`, a line of the players' consoles; that prints quotes too, so it goes without them.
 */
export function say(run: PluginRun, text: string): string {
  const plain = text.replace(/"/g, "'").replace(/\\/g, '/')
  if (Buffer.byteLength(plain) > SAY_BYTES) throw Error('This message is too long for the game. Shorten it.')
  const { settings, notes } = run
  if (settings.amxx?.enabled && settings.amxx.plugins.includes('nostalgia_admin') && notes.amxxLoaded)
    return `oa_say "${plain}"`
  return 'say ' + plain.replace(/;/g, ',').replace(/\/(?=\/)/g, '/ ')
}
