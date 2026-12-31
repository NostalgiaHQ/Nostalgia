// Asking the server of an id Tech 3 game, as Quake III Arena is, about itself: one `getstatus` packet, which it answers
// with its settings and a line for each player.
import dgram from 'node:dgram'
import type { Player, ServerInfo } from '../../shared/types.ts'

const HEADER = Buffer.alloc(4, 255)
/** The question `parseStatus` reads the answer to. */
export const STATUS_REQUEST = Buffer.concat([HEADER, Buffer.from('getstatus\n', 'latin1')])
const ANSWER = 'statusResponse\n'

/** A server's answer: what it says about itself, and who is on it. */
export type Status = { info: ServerInfo; players: Player[] }

/** A name without the game's colour codes: a caret and the colour's character. */
export const plainName = (name: string): string => name.replace(/\^[^^]/g, '')

/** `\key\value\key\value` as a map. */
function parseInfoString(text: string): Map<string, string> {
  const parts = text.split('\\').slice(1)
  const values = new Map<string, string>()
  for (let index = 0; index + 1 < parts.length; index += 2) values.set(parts[index] ?? '', parts[index + 1] ?? '')
  return values
}

/**
 * A `statusResponse` packet, or undefined for anything else. The game doesn't say who is a bot or how long anyone has
 * played: a bot is a player with no ping, and `seconds` is 0 for the driver to fill in (roster.ts).
 */
export function parseStatus(packet: Buffer): Status | undefined {
  if (packet.length < HEADER.length + ANSWER.length || !packet.subarray(0, 4).equals(HEADER)) return
  const text = packet.toString('latin1', 4)
  if (!text.startsWith(ANSWER)) return
  const [settings = '', ...lines] = text.slice(ANSWER.length).split('\n')
  const values = parseInfoString(settings)
  const slots = Number(values.get('sv_maxclients'))
  const map = values.get('mapname')
  if (!map || !Number.isInteger(slots)) return
  const players: Player[] = []
  for (const line of lines) {
    const found = /^(-?\d+) (\d+) "(.*)"$/.exec(line)
    if (!found) continue
    players.push({ name: plainName(found[3] ?? ''), score: Number(found[1]), seconds: 0, bot: found[2] === '0' })
  }
  return {
    info: {
      name: plainName(values.get('sv_hostname') ?? ''),
      map,
      players: players.length,
      slots,
      bots: players.filter(player => player.bot).length,
      ...(values.get('g_needpass') === '1' ? { locked: true as const } : {})
    },
    players
  }
}

/** What the server on this port answers, or undefined when it doesn't answer as these games do in time. */
export function status(port: number): Promise<Status | undefined> {
  return new Promise(resolve => {
    const socket = dgram.createSocket('udp4')
    const timer = setTimeout(finish, 850)
    function finish(answer?: Status) {
      clearTimeout(timer)
      socket.close()
      resolve(answer)
    }
    socket.on('error', () => finish())
    socket.on('message', packet => {
      const answer = parseStatus(packet)
      if (answer) finish(answer)
    })
    try {
      socket.connect(port, '127.0.0.1', () => socket.send(STATUS_REQUEST))
    } catch {
      // An unusable port (such as 0) has nothing to answer.
      finish()
    }
  })
}

export const query = async (port: number): Promise<ServerInfo | undefined> => (await status(port))?.info

export const queryPlayers = async (port: number): Promise<Player[] | undefined> => (await status(port))?.players
