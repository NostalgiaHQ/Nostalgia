// The server the window showed last, so it opens on that one again.
const KEY = 'nostalgia.server'

/** The one of `servers` that was shown last, while it's still there, or the first. */
export function lastServer(
  servers: readonly { id: number }[],
  storage: Pick<Storage, 'getItem'> = localStorage
): number | undefined {
  const last = Number(storage.getItem(KEY))
  return (servers.find(({ id }) => id === last) ?? servers[0])?.id
}

export const rememberServer = (id: number, storage: Pick<Storage, 'setItem'> = localStorage): void =>
  storage.setItem(KEY, String(id))
