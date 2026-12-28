import { test } from 'node:test'
import assert from 'node:assert/strict'
import { regionFrom, regionRender, normalizeExtract, termOf, studyKey } from '../src/scanRegion.ts'

test('selection clips to page bounds, supports reverse drag and rejects taps', () => {
  assert.deepEqual(regionFrom([1.5, 0.75], [0.5, -1], 300, 420), [0.5, 0, 0.5, 0.75])
  assert.deepEqual(regionFrom([0.25, 0.5], [0.75, 0.75], 300, 420), [0.25, 0.5, 0.5, 0.25])
  assert.equal(regionFrom([0, 0], [0.01, 0.2], 300, 420), undefined)
  assert.equal(regionFrom([0, 0], [0.5, 0.2], 0, 420), undefined)
})

test('OCR renders a bounded crop at PDF scale independent of screen zoom', () => {
  const small = regionRender([0.5, 0.25, 0.25, 0.125], 600, 800)
  assert.equal(small.width, 600 + 2 * small.pad)
  assert.equal(small.height, 400 + 2 * small.pad)
  assert.equal(small.x, small.pad - 1200)
  assert.equal(small.y, small.pad - 800)
  const large = regionRender([0, 0, 1, 1], 9000, 16000)
  assert.ok((large.width - 2 * large.pad) * (large.height - 2 * large.pad) < 2410000)
  assert.ok(regionRender([0, 0, 1, 1], 8000, 20).width < 4200)
})

test('page excerpts remain distinct and question notes follow the original question across views', () => {
  const item = { paperId: 'c8-1-r', number: 3, timed: false, review: false }
  assert.notEqual(studyKey(4), studyKey(5))
  assert.notEqual(studyKey(4), studyKey(4, item))
  assert.equal(studyKey(4, item), studyKey(6, { ...item, timed: true, review: true }))
  assert.notEqual(studyKey(4, item), studyKey(4, { ...item, number: 4 }))
  assert.notEqual(studyKey(4, item), studyKey(4, { ...item, paperId: 'c9-1-r' }))
})

test('normalize OCR line breaks and prevent whole sentences from becoming vocabulary', () => {
  assert.equal(normalizeExtract('  open\n   ﬁelds  '), 'open fields')
  assert.equal(normalizeExtract('a'.repeat(2048)).length, 2000)
  assert.equal(termOf(' “well-known” '), 'well-known')
  assert.equal(termOf('a useful phrase'), 'a useful phrase')
  assert.equal(termOf('She reads, but listens too.'), '')
  assert.equal(termOf('one two three four five six seven eight'), '')
  assert.equal(termOf('123'), '')
})
