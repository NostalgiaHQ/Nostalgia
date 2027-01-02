import dgram from 'node:dgram'
import net from 'node:net'

const FIRST = 30000
const LAST = 59999

/** Whether this machine lets a port be opened for TCP and UDP together. */
async function opensBoth(port: number): Promise<boolean> {
  const udp = dgram.createSocket('udp4')
  const tcp = net.createServer()
  const udpOpen = await new Promise<boolean>(resolve => {
    udp.once('error', () => resolve(false)).bind(port, '127.0.0.1', () => resolve(true))
  })
  const tcpOpen = await new Promise<boolean>(resolve => {
    tcp.once('error', () => resolve(false)).listen(port, '127.0.0.1', () => resolve(true))
  })
  if (udpOpen) await new Promise<void>(resolve => udp.close(resolve))
  if (tcpOpen) await new Promise(resolve => tcp.close(resolve))
  return udpOpen && tcpOpen
}

/**
 * A port free for both TCP and UDP, which the listener opens together. Windows sets blocks of ports aside for one or
 * the other, and the ports it picks itself can follow one another through such a block, so the tries are random.
 */
export async function freePort(isFree: (port: number) => Promise<boolean> = opensBoth): Promise<number> {
  for (let tries = 0; tries < 50; tries++) {
    const port = FIRST + Math.floor(Math.random() * (LAST - FIRST + 1))
    if (await isFree(port)) return port
  }
  throw Error('No port is free for both TCP and UDP.')
}
