// Electron's V8 sandbox cannot accept libquiche's native buffers. A local Node child owns QUIC and the loopback UDP
// sockets, for every server of the app. Only what the servers say of themselves and the session count cross the IPC
// channel.
import { fork } from 'node:child_process'
import { join } from 'node:path'
import type { Identity } from './certificate.ts'
import type { SiteState } from './site-content.ts'

/** The servers the site's page may join: each one's game port and what its answers come from now. */
export type PlaySites = { gamePort: number; site: SiteState }[]

export type StartPlay = {
  identity: Identity
  port: number
  host: string
  origin: string
  sites: PlaySites
}
/** What follows while the child runs: the servers as they are now. */
export type PlayNews = Pick<StartPlay, 'sites'>

/** Runs the listener in `dir` (dist/direct), and keeps it told of `sites`. */
export async function desktopPlay(
  dir: string,
  port: number,
  host: string,
  origin: string,
  sites: () => PlaySites,
  identity: Identity
) {
  const child = fork(join(dir, 'listener.cjs'), [], {
    execPath: join(dir, process.platform === 'win32' ? 'node.exe' : 'node'),
    execArgv: [],
    windowsHide: true,
    stdio: ['ignore', 'inherit', 'inherit', 'ipc']
  })
  let alive = true
  let active = 0
  let timer: ReturnType<typeof setInterval> | undefined
  const exited = new Promise<void>(resolve => {
    child.once('close', () => {
      alive = false
      clearInterval(timer)
      resolve()
    })
  })
  async function close() {
    clearInterval(timer)
    if (alive) child.kill()
    await exited
  }
  let previous: string
  /** Tells the child of the servers, when anything about them changed. */
  function update() {
    const now = sites()
    const value = JSON.stringify(now)
    if (value === previous || !child.connected) return
    previous = value
    child.send({ sites: now } satisfies PlayNews)
  }
  try {
    const first = sites()
    previous = JSON.stringify(first)
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('Web play startup timed out')), 15000)
      child.on('error', error => {
        clearTimeout(timeout)
        // Never started, so it never closes.
        if (child.pid === undefined) alive = false
        reject(error)
      })
      child.on('message', message => {
        if (message === 'ready') {
          clearTimeout(timeout)
          resolve()
        }
        if (typeof message === 'number') active = message
      })
      void exited.then(() => {
        clearTimeout(timeout)
        reject(Error('Web play listener exited'))
      })
      if (child.pid !== undefined) child.send({ port, host, origin, identity, sites: first } satisfies StartPlay)
    })
    timer = setInterval(update, 500).unref()
    return {
      get active() {
        return active
      },
      get alive() {
        return alive
      },
      update,
      close
    }
  } catch (error) {
    if (alive) await close()
    throw error
  }
}
