// The log a GoldSrc engine sends over UDP (`logaddress`), here on this computer. It comes one packet a line, which is what
// makes it worth more than the console's output: a line break in a player's text can't start a line of its own.
import dgram from 'node:dgram'
import type { AddressInfo } from 'node:net'

const HEADER = '\xff\xff\xff\xfflog '
/** Every line starts with when it was written. */
const TIME = /^\d\d\/\d\d\/\d{4} - \d\d:\d\d:\d\d: /

/** The text of one packet, without its header, its time and its line end; undefined for anything else. */
export function logLine(packet: Buffer): string | undefined {
  if (packet.toString('latin1', 0, HEADER.length) !== HEADER) return
  const text = packet.toString('utf8', HEADER.length).replace(/\0[^]*$/, '')
  return TIME.test(text) ? text.replace(TIME, '').replace(/\r?\n$/, '') : undefined
}

export type GameLog = { port: number; close(): void }

/**
 * Opens a port of this computer for the log of the game server on `from`, and calls `line` for each of its lines. Packets
 * from anywhere else are dropped.
 */
export function openLog(from: number, line: (text: string) => void): Promise<GameLog> {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket('udp4')
    socket.once('error', reject)
    socket.on('message', (packet, sender) => {
      if (sender.port !== from || sender.address !== '127.0.0.1') return
      const text = logLine(packet)
      if (text !== undefined) line(text)
    })
    socket.bind(0, '127.0.0.1', () => {
      socket.off('error', reject)
      // An error later, such as a full buffer, costs a line of the chat and nothing else.
      socket.on('error', () => {})
      let open = true
      resolve({
        port: (socket.address() as AddressInfo).port,
        close: () => {
          if (open) socket.close()
          open = false
        }
      })
    })
  })
}
