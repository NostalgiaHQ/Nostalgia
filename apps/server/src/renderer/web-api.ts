// Nostalgia Server's API in a browser: the calls the desktop app makes over IPC, sent to the Docker image's web server
// instead. The page shows one of the container's servers at a time, and `connect` points the calls and the news at it.
import { channels, type NostalgiaApi, type Snapshot } from '../shared/types.ts'
import { copyText } from './dom.ts'
import { pageRoot } from './page-root.ts'
import { playPages } from './play-pages.ts'
import { createTarget, type NewsTopic } from './server-target.ts'
import { pageAddress } from './view.ts'
import { openStream, type Stream } from './web-stream.ts'

const target = createTarget()
let stream: Stream | undefined

/** POSTs a call and returns its result. An ended session reloads the page, which then asks to sign in. */
export async function post<T>(url: string, arg?: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ arg })
  })
  if (response.status === 401) location.reload()
  const { result, error } = (await response.json()) as { result?: T; error?: string }
  if (error) throw Error(error)
  return (result ?? undefined) as T
}

/** Calls the shown server. */
const call = <T>(name: string, arg?: unknown): Promise<T> =>
  target.call(id => post<T>(`${serverPage(id)}api/${name}`, arg))

/** Each server's own address, under the container's. */
export const serverPage = (id: number): string => `${pageRoot()}servers/${id}/`

/** Points the calls and the news at a server, and returns its snapshot. */
export function connect(id: number): Promise<Snapshot> {
  stream?.close()
  target.point(id)
  const news = (topic: NewsTopic) => (data: unknown) => target.news(id, topic, data)
  stream = openStream(`${serverPage(id)}api/events`, {
    topics: {
      state: news('state'),
      log: news('log'),
      chat: news('chat'),
      progress: news('progress'),
      refresh: news('refresh')
    },
    again: () => void call<Snapshot>('snapshot').then(news('refresh'), () => undefined)
  })
  return call<Snapshot>('snapshot')
}

const hasPlayPage = playPages(url => fetch(url, { method: 'HEAD' }).then(response => response.ok))

export const webApi = {
  mac: false,
  web: true,
  ...Object.fromEntries(channels.map(name => [name, (arg?: unknown) => call(name, arg)])),
  copy: async (kind: 'address' | 'logs') => {
    const text = await call<string>('copy', kind)
    await copyText(kind === 'address' ? pageAddress(text, location.hostname) : text)
  },
  hide: async () => undefined,
  playPage: async () => {
    const id = target.id()
    if (id === undefined) return null
    const base = serverPage(id)
    return (await hasPlayPage(base)) && id === target.id() ? `${base}play/` : null
  },
  ...target.listening
} as unknown as NostalgiaApi
