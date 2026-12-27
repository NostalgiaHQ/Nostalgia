// Sends the container a game file in parts, one after another, and goes on from what the container has when a part or its
// answer is lost on the way. No DOM, so it is unit tested (tests/upload.test.ts).
import { UPLOAD_PART } from '../../shared/upload.ts'

/** A part on its way: its place in the file, and its bytes. */
export type Part = { id: string; at: number; size: number; data: Blob }

/** The container refused the file. Sending it again changes nothing. */
export class Refused extends Error {}

export type Sending = {
  /** Sends a part and answers how much the container has now. Throws `Refused`, or anything else for a lost part. */
  send(part: Part): Promise<{ received: number }>
  progress(sent: number): void
  signal: AbortSignal
  /** Waits before a lost part is sent again. */
  wait?(milliseconds: number): Promise<void>
  partSize?: number
}

/** How often in a row a part is tried, and the wait after the first loss, which doubles each time. */
const TRIES = 6
const FIRST_WAIT = 500

const sleep = (milliseconds: number) => new Promise<void>(resolve => setTimeout(resolve, milliseconds))

/** A name for one upload. crypto.randomUUID needs HTTPS, which a page on a home network may not have. */
export const uploadId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('')

export async function sendFile(id: string, file: Blob, sending: Sending): Promise<void> {
  const { send, progress, signal, wait = sleep, partSize = UPLOAD_PART } = sending
  const { size } = file
  let at = 0
  let lost = 0
  // An empty file is sent too: the container says what is wrong with it.
  do {
    signal.throwIfAborted()
    let received: number
    try {
      ;({ received } = await send({ id, at, size, data: file.slice(at, at + partSize) }))
    } catch (error) {
      signal.throwIfAborted()
      if (error instanceof Refused || ++lost >= TRIES) throw error
      await wait(FIRST_WAIT * 2 ** (lost - 1))
      continue
    }
    // An answer that brings the page no further, again and again, would never end.
    if (received > at) lost = 0
    else if (++lost >= TRIES) throw Error('The upload doesn’t get any further. Try again.')
    at = received
    progress(at)
  } while (at < size)
}
