import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createJiti } from 'jiti'
const { shareUrl, parseShareHash, matchProgramme, matchClasses } = await createJiti(
  import.meta.url,
).import('../src/services/shareLink.ts')
const a = '01---1-letnik-VS-Informacijski-sistemi-Redni.ics'
const b = '07---2-letnik-VS-Informacijski-sistemi-Redni.ics'
const published = [
  'P-Baze podatkov-VS-Redni',
  'V-Baze podatkov-1. skupina-VS-Redni',
  'P-Osnove športne medicine-VS-Redni',
  'V-Osnove športne medicine-2.a skupina-VS-Redni',
]
test('a shared link restores programmes, groups and classes, and rejects damaged links', () => {
  const chosen = [published[0], published[1], published[3]]
  const url = new URL(
    shareUrl('https://umcalendar.com', [
      { name: a, group: '2', classes: null, published },
      { name: b, group: null, classes: chosen, published },
      { name: b, group: null, classes: [], published },
    ]),
  )
  assert.match(url.hash, /[0-9a-z]$/)
  const [first, second, third] = parseShareHash(url.hash)
  assert.equal(matchProgramme(first, [b, a]), a)
  assert.equal(first.group, '2')
  assert.equal(first.classes, null)
  assert.deepEqual(matchClasses(second.classes, published).titles.sort(), [...chosen].sort())
  assert.deepEqual(third.classes, { subjects: [], titles: [] })
  // A whole subject also covers classes published after the link was made.
  const exam = 'P-Baze podatkov - 1. kolokvij-VS-Redni'
  assert.ok(matchClasses(second.classes, [...published, exam]).titles.includes(exam))
  assert.equal(matchClasses(second.classes, []).missing, 2)
  assert.equal(matchProgramme(first, ['01---Renamed.ics']), '01---Renamed.ics')
  assert.equal(matchProgramme(first, [b]), null)
  for (const bad of [
    '',
    '#x=1',
    '#t=',
    '#t=1',
    '#t=2_01-abc-',
    '#t=1_<script>',
    '#t=1_01-abc-2-zz',
  ])
    assert.equal(parseShareHash(bad), null, bad)
})
