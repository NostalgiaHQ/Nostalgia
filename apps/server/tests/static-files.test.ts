import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { writeGzipCopies } from '../src/web/gzip-copies.ts'
import { sendStatic, takesGzip } from '../src/web/static-files.ts'

const SCRIPT = 'start();\n'.repeat(500)

/** A page's folder as a build leaves it, behind a web server, and one plain request to it: fetch() unpacks answers. */
async function serve(run: (ask: Ask, dir: string) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'static-files-'))
  fs.mkdirSync(path.join(dir, 'art'))
  fs.writeFileSync(path.join(dir, 'play.js'), SCRIPT)
  fs.writeFileSync(path.join(dir, 'small.js'), 'start()')
  fs.writeFileSync(path.join(dir, 'art', 'mode.webp'), SCRIPT)
  fs.writeFileSync(path.join(dir, 'art', 'mark.svg'), SCRIPT)
  writeGzipCopies(dir)
  const server = http.createServer((req, res) => {
    if (!sendStatic(req, res, path.join(dir, req.url!), 'text/plain', { 'X-Own': '1' })) res.writeHead(404).end()
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  const ask: Ask = (name, headers = {}, method = 'GET') =>
    new Promise((resolve, reject) => {
      const request = http.request({ host: '127.0.0.1', port, path: '/' + name, method, headers }, async answer => {
        const chunks: Buffer[] = []
        for await (const chunk of answer) chunks.push(chunk as Buffer)
        resolve({ status: answer.statusCode!, headers: answer.headers, body: Buffer.concat(chunks) })
      })
      request.on('error', reject).end()
    })
  try {
    await run(ask, dir)
  } finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
type Ask = (
  name: string,
  headers?: Record<string, string>,
  method?: string
) => Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>

test('a build leaves compressed copies of what gets smaller by it, and of nothing else', async () => {
  await serve(async (_ask, dir) => {
    const copies = fs.readdirSync(dir, { recursive: true }).filter(name => String(name).endsWith('.gz'))
    assert.deepEqual(copies.map(name => String(name).replaceAll(path.sep, '/')).sort(), [
      'art/mark.svg.gz',
      'play.js.gz'
    ])
  })
})

test('a browser that takes gzip gets the compressed copy, and any other the file itself', async () => {
  await serve(async ask => {
    const small = await ask('play.js', { 'accept-encoding': 'gzip, deflate, br' })
    assert.equal(small.headers['content-encoding'], 'gzip')
    assert.equal(Number(small.headers['content-length']), small.body.length)
    assert.ok(small.body.length < SCRIPT.length / 10)
    assert.equal(gunzipSync(small.body).toString(), SCRIPT)
    const plain = await ask('play.js')
    assert.equal(plain.headers['content-encoding'], undefined)
    assert.equal(plain.body.toString(), SCRIPT)
    for (const { headers } of [small, plain]) {
      assert.equal(headers.vary, 'Accept-Encoding')
      assert.equal(headers['x-own'], '1')
      assert.equal(headers['cache-control'], 'no-cache')
    }
    const picture = await ask('art/mode.webp', { 'accept-encoding': 'gzip' })
    assert.equal(picture.headers['content-encoding'], undefined)
    assert.equal(picture.body.toString(), SCRIPT)
  })
})

test('a file the browser has is not sent again until it changes', async () => {
  await serve(async (ask, dir) => {
    const gzip = { 'accept-encoding': 'gzip' }
    const first = await ask('play.js', gzip)
    const etag = first.headers.etag!
    for (const known of [etag, `W/${etag}`, `"other", ${etag}`]) {
      const again = await ask('play.js', { ...gzip, 'if-none-match': known })
      assert.equal(again.status, 304, known)
      assert.equal(again.body.length, 0)
      assert.equal(again.headers.etag, etag)
    }
    assert.equal((await ask('play.js', { 'if-none-match': etag })).status, 200, 'the plain file is another answer')
    fs.utimesSync(path.join(dir, 'play.js'), new Date(), new Date(Date.now() + 5000))
    assert.equal((await ask('play.js', { ...gzip, 'if-none-match': etag })).status, 200)
  })
})

test('HEAD gets the same headers alone, and a file or folder that is not one gets nothing', async () => {
  await serve(async ask => {
    const head = await ask('play.js', { 'accept-encoding': 'gzip' }, 'HEAD')
    assert.equal(head.status, 200)
    assert.equal(head.headers['content-encoding'], 'gzip')
    assert.equal(head.body.length, 0)
    for (const name of ['none.js', 'art']) assert.equal((await ask(name)).status, 404, name)
  })
})

test('gzip is taken only by name, and not when it is refused', () => {
  for (const yes of ['gzip', 'br, GZIP', 'deflate, gzip;q=0.5']) assert.ok(takesGzip(yes), yes)
  for (const no of [undefined, '', 'br', 'gzip;q=0', 'gzip; q=0.0, br', 'x-gzip']) assert.ok(!takesGzip(no), String(no))
})
