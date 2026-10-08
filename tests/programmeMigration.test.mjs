import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createJiti } from 'jiti'

const { migrateProgrammePreferences } = await createJiti(import.meta.url).import(
  '../src/services/programmeMigration.ts',
)
const oldName = '07---Old programme.ics'
const renamed = '07---Current programme.ics'
const other = '08---Other programme.ics'

test('renames saved programmes by code while preserving order, groups and visibility', () => {
  const result = migrateProgrammePreferences(
    [other, oldName],
    { [oldName]: '2.skupina', [other]: null },
    [oldName],
    [renamed, other],
  )
  assert.deepEqual(result.selected, [other, renamed])
  assert.equal(result.groups[renamed], '2.skupina')
  assert.equal(result.groups[other], null)
  assert.deepEqual(result.hidden, [renamed])
})
test('keeps exact matches and unavailable offline selections without guessing another programme', () => {
  const unmatched = '99---Unavailable.ics'
  assert.deepEqual(
    migrateProgrammePreferences([oldName, unmatched, 'Uncoded.ics'], {}, [], [oldName, renamed])
      .selected,
    [oldName, unmatched, 'Uncoded.ics'],
  )
})
test('deduplicates renamed selections and preserves an existing current group preference', () => {
  const groups = { [oldName]: '2.skupina', [renamed]: '1.skupina' }
  const result = migrateProgrammePreferences(
    [oldName, renamed],
    groups,
    [oldName, renamed],
    [renamed],
  )
  assert.deepEqual(result.selected, [renamed])
  assert.deepEqual(result.hidden, [renamed])
  assert.equal(result.groups[renamed], '1.skupina')
  assert.deepEqual(groups, { [oldName]: '2.skupina', [renamed]: '1.skupina' })
})

test('preserves class choices including empty selections when programme names change', () => {
  const classes = { [oldName]: ['P-Math'], [other]: [] }
  const result = migrateProgrammePreferences([oldName, other], {}, [], [renamed, other], classes)
  assert.deepEqual(result.classes[renamed], ['P-Math'])
  assert.deepEqual(result.classes[other], [])
  assert.deepEqual(classes, { [oldName]: ['P-Math'], [other]: [] })
  const current = migrateProgrammePreferences([oldName], {}, [], [renamed], {
    [oldName]: ['P-Math'],
    [renamed]: [],
  })
  assert.deepEqual(current.classes[renamed], [])
})
