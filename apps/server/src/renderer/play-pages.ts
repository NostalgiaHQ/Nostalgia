// Which servers have a play page. A server's game decides (Counter-Strike's servers have one where the image was built
// with it, Quake III Arena's have none), so each server is asked, once.

/**
 * Asks whether the server at `base` has a play page, with `head`, which says whether a HEAD request for an address
 * succeeds. An answer is kept; a request that failed is made again the next time.
 */
export function playPages(head: (url: string) => Promise<boolean>): (base: string) => Promise<boolean> {
  const asked = new Map<string, Promise<boolean>>()
  return base => {
    let answer = asked.get(base)
    if (!answer) {
      answer = head(`${base}play/`).catch(() => {
        asked.delete(base)
        return false
      })
      asked.set(base, answer)
    }
    return answer
  }
}
