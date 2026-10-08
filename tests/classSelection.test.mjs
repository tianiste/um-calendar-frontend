import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createJiti } from 'jiti'

const jiti = createJiti(import.meta.url)
const { classTitle, classTitles, classVisible, isClassSelections } = await jiti.import(
  '../src/services/classSelection.ts',
)
const event = (programme, title, id) => ({ programme, title, id })

test('selected classes include every occurrence without changing other programmes', () => {
  const events = [
    event('Main', 'P-Mathematics', 'main'),
    event('Extra', 'P-Mathematics', 'week1'),
    event('Extra', ' P-Mathematics ', 'week2'),
    event('Extra', 'V-Mathematics 1. skupina', 'lab'),
    event('Extra', 'P-Physics', 'physics'),
  ]
  assert.deepEqual(
    events
      .filter((item) => classVisible(item, { Extra: ['P-Mathematics'] }))
      .map((item) => item.id),
    ['main', 'week1', 'week2'],
  )
  assert.equal(classVisible(event('Extra', 'P-New class'), { Extra: ['P-Mathematics'] }), false)
})

test('missing preference shows all classes; explicit empty selection shows none', () => {
  const item = event('Extra', 'P-Mathematics')
  assert.equal(classVisible(item, {}), true)
  assert.equal(classVisible(item, { Extra: [] }), false)
  assert.equal(classVisible(item, { Extra: ['Removed class'] }), false)
})

test('normalizes formatting without merging different activities or groups', () => {
  assert.equal(classTitle('  V-Math  1.\nskupina  '), 'V-Math 1. skupina')
  assert.notEqual(classTitle('P-Math'), classTitle('V-Math'))
  assert.notEqual(classTitle('V-Math 1. skupina'), classTitle('V-Math 2. skupina'))
})

test('programme previews and saved selections share a sorted, deduplicated class list', () => {
  const events = [
    event('Extra', 'P-Physics'),
    event('Extra', 'P-Math'),
    event('Extra', ' P-Math '),
    event('Extra', 'V-Math'),
  ]
  assert.deepEqual(classTitles(events), ['P-Math', 'P-Physics', 'V-Math'])
  assert.deepEqual(classTitles([]), [])
})

test('validates saved preferences and survives JSON persistence', () => {
  const selections = { Main: ['P-Math'], Extra: [] }
  assert.equal(isClassSelections(JSON.parse(JSON.stringify(selections))), true)
  assert.equal(isClassSelections({}), true)
  for (const invalid of [null, [], 'bad', { Extra: null }, { Extra: [42] }, { Extra: 'Math' }]) {
    assert.equal(isClassSelections(invalid), false)
  }
})
