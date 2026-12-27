// The sign-in to Steam in the container's Game files page (src/renderer/docker/steam-view.ts).
import assert from 'node:assert/strict'
import test from 'node:test'
import { qrPath, steamView, wayOf } from '../src/renderer/docker/steam-view.ts'

test('the QR code comes first, follows Steam, and can be asked for again after a failure', () => {
  assert.deepEqual(steamView({ step: 'starting' }, 'qr')?.text, 'Asking Steam for a code…')
  assert.deepEqual(steamView({ step: 'qr', rows: ['1'] }, 'qr')?.rows, ['1'])
  assert.equal(steamView({ step: 'idle' }, 'qr', true)?.again, false)
  assert.equal(steamView({ step: 'idle' }, 'qr')?.again, true, 'another page stopped it')
  assert.equal(steamView({ step: 'idle', problem: 'No.' }, 'qr', true)?.bad, false, 'a new one is on its way')
  const failed = steamView({ step: 'idle', problem: 'No.' }, 'qr')
  assert.deepEqual([failed?.part, failed?.text, failed?.bad, failed?.again], ['qr', 'No.', true, true])
})

test('a name and password show the form, then what Steam asks for', () => {
  const part = (...args: Parameters<typeof steamView>) => steamView(...args)?.part
  assert.equal(part({ step: 'idle' }, 'password'), 'password')
  assert.equal(part({ step: 'starting' }, 'password'), 'wait')
  assert.equal(part({ step: 'confirm' }, 'password'), 'wait')
  assert.equal(part({ step: 'code', from: 'app', wrong: false }, 'password'), 'guard')
  assert.equal(part({ step: 'idle', problem: 'No.' }, 'password'), 'password')
  assert.match(steamView({ step: 'code', from: 'email', wrong: false }, 'password')?.text ?? '', /email/)
  const wrong = steamView({ step: 'code', from: 'app', wrong: true }, 'password')
  assert.match(wrong?.text ?? '', /^That code wasn’t right\. Open the Steam app/)
  assert.equal(wrong?.bad, true)
})

test('the sign-in is over once the download runs, and another page joins one where it is', () => {
  assert.equal(steamView({ step: 'downloading' }, 'qr'), undefined)
  assert.equal(steamView({ step: 'checking' }, 'password'), undefined)
  assert.equal(wayOf({ step: 'qr', rows: [] }), 'qr')
  assert.equal(wayOf({ step: 'code', from: 'app', wrong: false }), 'password')
  assert.equal(wayOf({ step: 'idle' }), undefined)
})

test('a QR code is drawn a run of dark squares at a time', () => {
  assert.equal(qrPath(['1101', '0000', '0010']), 'M0 0h2v1h-2zM3 0h1v1h-1zM2 2h1v1h-1z')
})
