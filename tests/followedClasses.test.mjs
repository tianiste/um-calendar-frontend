import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createJiti } from 'jiti'
const { followedClasses } = await createJiti(import.meta.url).import(
  '../src/services/classSubject.ts',
)
test('a partial selection gains midterms and matching classes, not other groups or subjects', () => {
  const known = ['P-Math-VS-Redni', 'V-Math-1. skupina-VS-Redni', 'V-Math-2. skupina-VS-Redni']
  const published = [
    ...known,
    'P-Math - 1. kolokvij-VS-Redni',
    'e-V-Math-2. skupina-VS-Redni',
    'e-V-Math-1. skupina-VS-Redni',
    'P-Physics-VS-Redni',
  ]
  assert.deepEqual(followedClasses(['V-Math-2. skupina-VS-Redni'], known, published), [
    'P-Math - 1. kolokvij-VS-Redni',
    'e-V-Math-2. skupina-VS-Redni',
  ])
  assert.equal(followedClasses(known, known, published).length, 3)
  assert.deepEqual(followedClasses([], known, published), [])
})
