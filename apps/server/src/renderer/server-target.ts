// The one server a page shows of the several its host runs: the calls about it, and its news. The Docker page
// (web-api.ts) and the desktop app's (desktop/api.ts) each point it at the server the host picks.
import type { ChatMessage, LogEntry, NostalgiaApi, Progress, ServerState, Snapshot } from '../shared/types.ts'

/** The page moved on to another server before this call was answered. It has nothing to tell the host. */
export class Superseded extends Error {
  constructor() {
    super('')
  }
}

type News = {
  state: ServerState
  log: LogEntry
  chat: ChatMessage | null
  refresh: Snapshot
  progress: Progress | null
}
export type NewsTopic = keyof News

export function createTarget() {
  const listeners: { [Topic in NewsTopic]: ((data: News[Topic]) => void)[] } = {
    state: [],
    log: [],
    chat: [],
    refresh: [],
    progress: []
  }
  let shown: { id: number; left: Promise<never>; leave(): void } | undefined
  const hear =
    <Topic extends NewsTopic>(topic: Topic) =>
    (callback: (data: News[Topic]) => void): void =>
      void (listeners[topic] as ((data: News[Topic]) => void)[]).push(callback)
  return {
    /** The server the page shows. */
    id: (): number | undefined => shown?.id,
    /** Points the page at a server. Calls about the last one end as Superseded. */
    point(id: number): void {
      shown?.leave()
      let leave = () => {}
      const left = new Promise<never>((_resolve, reject) => {
        leave = () => reject(new Superseded())
      })
      // Nobody may be waiting when the page moves on.
      left.catch(() => undefined)
      shown = { id, left, leave }
    },
    /** A call about the shown server. Its answer counts only while the page still shows that server. */
    call<T>(make: (id: number) => Promise<T>): Promise<T> {
      if (!shown) return Promise.reject(Error('No server is chosen.'))
      return Promise.race([make(shown.id), shown.left])
    },
    /** Takes news about a server, which the page hears if it shows that one. */
    news(id: number, topic: NewsTopic, data: unknown): void {
      if (shown?.id !== id) return
      for (const listener of listeners[topic]) (listener as (data: unknown) => void)(data)
    },
    /** The listeners of `window.nostalgia`. */
    listening: {
      onState: hear('state'),
      onLog: hear('log'),
      onChat: hear('chat'),
      onRefresh: hear('refresh'),
      onProgress: hear('progress')
    } satisfies Pick<NostalgiaApi, 'onState' | 'onLog' | 'onChat' | 'onRefresh' | 'onProgress'>
  }
}
