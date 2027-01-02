import assert from 'node:assert/strict'
import test from 'node:test'
import { checkGroups, readGroup } from './check-groups.ts'

test('CHECK_GROUP picks one group of the in-server checks, or all of them when it is not set', () => {
  for (const group of checkGroups) assert.equal(readGroup(group), group)
  assert.equal(readGroup(undefined), undefined)
  assert.equal(readGroup(''), undefined)
})

test('a CHECK_GROUP that does not exist fails, where it would otherwise pass without a check', () => {
  assert.throws(() => readGroup('half-life'), /CHECK_GROUP is half-life, not one of counterstrike/)
})
