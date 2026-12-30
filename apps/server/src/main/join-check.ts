// Whether what a player typed is the server's join password, asked before their game downloads anything. The game itself
// checks it again as they join, so this lets nobody in: it saves a download, and says "wrong" at once. Guesses are
// limited for each address, as the games limit joins.
import { createHash, timingSafeEqual } from 'node:crypto'
import type http from 'node:http'
import type { JoinCheck } from '../../../../packages/protocol/src/joinPassword.ts'

/** Wrong passwords one address may send at once, and how long each takes to be forgiven. */
export const GUESSES = 5
export const FORGIVEN_MS = 2000
/** The most addresses remembered. Past it new ones share one count, so a flood of them can't fill the memory. */
const ADDRESSES = 4096
const OTHERS = ''

const digest = (text: string) => createHash('sha256').update(text).digest()

/** `password` is the server's now, or '' for none. */
export function createJoinCheck(password: () => string, now: () => number = Date.now) {
  /** When each address's wrong guesses are all forgiven. */
  const wrong = new Map<string, number>()

  function keyOf(address: string, at: number): string {
    if (wrong.has(address) || wrong.size < ADDRESSES) return address
    for (const [known, until] of wrong) if (until <= at) wrong.delete(known)
    return wrong.size < ADDRESSES ? address : OTHERS
  }

  return (typed: unknown, address: string): JoinCheck => {
    const right = password()
    if (!right) return { ok: true }
    const at = now()
    const key = keyOf(address, at)
    const until = Math.max(wrong.get(key) ?? 0, at)
    if (until - at > (GUESSES - 1) * FORGIVEN_MS) return { ok: false, wait: true }
    if (typeof typed === 'string' && timingSafeEqual(digest(typed), digest(right))) return { ok: true }
    wrong.set(key, until + FORGIVEN_MS)
    return { ok: false }
  }
}
export type PasswordCheck = ReturnType<typeof createJoinCheck>

/** More than any password with its JSON around it. */
const BODY_LIMIT = 1024

async function typedIn(request: http.IncomingMessage): Promise<unknown> {
  let body = ''
  for await (const chunk of request) {
    body += chunk
    if (body.length > BODY_LIMIT) return undefined
  }
  try {
    const data: unknown = JSON.parse(body)
    return typeof data === 'object' && data !== null && 'password' in data ? data.password : undefined
  } catch {
    return undefined
  }
}

/** Answers a POST of `{ password }`. Another site's page can't send one: browsers ask first about its content type. */
export async function answerJoinCheck(
  request: http.IncomingMessage,
  check: PasswordCheck
): Promise<{ code: number; body: JoinCheck | { error: string } }> {
  if (request.method !== 'POST') return { code: 405, body: { error: 'Use POST.' } }
  if (request.headers['content-type']?.split(';')[0] !== 'application/json')
    return { code: 415, body: { error: 'Send JSON.' } }
  const typed = await typedIn(request)
  if (typeof typed !== 'string') return { code: 400, body: { error: 'Send a password.' } }
  return { code: 200, body: check(typed, request.socket.remoteAddress ?? '') }
}
