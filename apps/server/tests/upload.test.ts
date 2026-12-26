// The page's side of uploading a game file (src/renderer/docker/upload.ts): parts in order, and what happens to lost ones.
import assert from 'node:assert/strict'
import test from 'node:test'
import { type Part, Refused, sendFile, uploadId } from '../src/renderer/docker/upload.ts'

const FILE = new Blob(['0123456789'])

/** A container that keeps what it is sent, after `lose` had its say on each part. */
function container(lose: (count: number) => 'request' | 'answer' | undefined = () => undefined) {
  let text = ''
  let count = 0
  const waits: number[] = []
  const sent: number[] = []
  const abort = new AbortController()
  const run = (id = 'an-upload') =>
    sendFile(id, FILE, {
      partSize: 4,
      signal: abort.signal,
      progress: value => sent.push(value),
      wait: async time => void waits.push(time),
      async send({ at, data }: Part) {
        const lost = lose(++count)
        if (lost === 'request') throw TypeError('Failed to fetch')
        if (at === text.length) text += await data.text()
        if (lost === 'answer') throw TypeError('Failed to fetch')
        return { received: text.length }
      }
    })
  return { run, waits, sent, abort, text: () => text, count: () => count }
}

test('a file goes in parts, in order, and says how far it is', async () => {
  const to = container()
  await to.run()
  assert.equal(to.text(), '0123456789')
  assert.deepEqual(to.sent, [4, 8, 10])
  assert.deepEqual(to.waits, [])
})

test('a lost part is sent again after a wait, and one whose answer was lost is not doubled', async () => {
  const to = container(count => (count === 2 || count === 3 ? 'request' : count === 4 ? 'answer' : undefined))
  await to.run()
  assert.equal(to.text(), '0123456789')
  assert.deepEqual(to.waits, [500, 1000, 2000])
})

test('a connection that stays away ends the upload, as does an answer that never gets further', async () => {
  const gone = container(() => 'request')
  await assert.rejects(gone.run(), /Failed to fetch/)
  assert.equal(gone.count(), 6)
  let asked = 0
  const stuck = sendFile('an-upload', FILE, {
    signal: new AbortController().signal,
    progress: () => {},
    wait: async () => {},
    send: async () => (asked++, { received: 0 })
  })
  await assert.rejects(stuck, /doesn’t get any further/)
  assert.equal(asked, 6)
})

test('a refused file is not sent again, and a stopped one ends at once', async () => {
  let asked = 0
  const refused = sendFile('an-upload', FILE, {
    signal: new AbortController().signal,
    progress: () => {},
    send: async () => {
      asked++
      throw new Refused('Another file.')
    }
  })
  await assert.rejects(refused, /Another file/)
  assert.equal(asked, 1)
  const to = container()
  to.abort.abort()
  await assert.rejects(to.run(), { name: 'AbortError' })
  assert.equal(to.count(), 0)
})

test('an upload has a name of its own, in the form the container takes', () => {
  assert.match(uploadId(), /^[\w-]{8,64}$/)
  assert.notEqual(uploadId(), uploadId())
})
