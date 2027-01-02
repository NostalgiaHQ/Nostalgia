import test from 'node:test'
import assert from 'node:assert/strict'
import { freePort } from './free-port.ts'

test('the tries for a free port are spread out, so one block set aside cannot use them all', async () => {
  const tried: number[] = []
  const none = async (port: number) => {
    tried.push(port)
    return false
  }
  await assert.rejects(freePort(none), /No port is free/)
  assert.ok(Math.max(...tried) - Math.min(...tried) > 5000)
})
